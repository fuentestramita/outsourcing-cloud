import { NotFoundError } from '../../shared/errors.js';
import { ppuConDigito } from '../../shared/ppu.js';
import type { PlantillasStore } from './certificados.plantillas.js';
import type { CertificadosRepository, DatosCertificado } from './certificados.repository.js';
import {
  CAMPOS_PARRAFO,
  type CampoParrafo,
  type Certificado,
  type PlantillaCliente,
  type Plantillas,
  type TipoCertificado,
} from './certificados.schemas.js';

const ZONA = 'America/Santiago';

/** "18 de diciembre de 2026": the format of the ASP (day with two digits, month in words). */
function fechaEnPalabras(fecha: Date): string {
  return new Intl.DateTimeFormat('es-CL', {
    timeZone: ZONA,
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(fecha);
}

/** The contract expiry ("dd/mm/aaaa" from the SP) in words; the ASP text when there is none. */
function vencimientoEnPalabras(valor: string | null): string {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor ?? '');
  if (!partes) return '**** SIN FECHA *****';
  const [, dia, mes, ano] = partes;
  // Noon UTC: the same calendar day in Chile.
  return fechaEnPalabras(new Date(`${String(ano)}-${String(mes)}-${String(dia)}T12:00:00Z`));
}

const valor = (texto: string | null | undefined) => (texto ?? '').trim();
const mayusculas = (texto: string | null | undefined) => valor(texto).toUpperCase();

function camposParrafo(d: DatosCertificado): Record<CampoParrafo, string> {
  return {
    tipoVehiculo: mayusculas(d.TipoVehiculo),
    marca: mayusculas(d.Marca),
    modelo: mayusculas(d.Modelo),
    ano: d.AnoFabricacion === null ? '' : String(d.AnoFabricacion),
    ppu: valor(d.PPU),
    razonSocialCliente: valor(d.RazonSocialCliente),
    rutCliente: valor(d.RutCliente),
    domicilioCliente: [d.DomicilioCliente, d.NumDomicilioCliente, d.ComplementoCliente]
      .map(mayusculas)
      .filter(Boolean)
      .join(' '),
    comunaCliente: valor(d.ComunaCliente),
  };
}

const esCampo = (nombre: string): nombre is CampoParrafo =>
  (CAMPOS_PARRAFO as readonly string[]).includes(nombre);

/** Fills {campo} with the data of the record; unknown placeholders stay as they are. */
export function llenarParrafo(parrafo: string, campos: Record<CampoParrafo, string>): string {
  return parrafo.replace(/\{(\w+)\}/g, (marca, nombre: string) =>
    esCampo(nombre) ? campos[nombre] : marca,
  );
}

/** Images of the client's templates: the only ones its users may load. */
function imagenesDe(plantilla: PlantillaCliente | undefined): Set<string> {
  const nombres = new Set<string>();
  if (plantilla?.encabezado && 'imagen' in plantilla.encabezado) {
    nombres.add(plantilla.encabezado.imagen.toLowerCase());
  }
  for (const firmas of Object.values(plantilla?.firmas ?? {})) {
    for (const firma of firmas ?? []) nombres.add(firma.imagen.toLowerCase());
  }
  return nombres;
}

/** Certificados Masivos: Leasing and Copec of each record, as certificadosmasivos.asp. */
export const TIPOS_MASIVOS = ['leasing', 'copec'] as const satisfies readonly TipoCertificado[];

export interface CertificadosService {
  emitir(clienteId: number, tipo: TipoCertificado, maestroId: number): Promise<Certificado>;
  /** No correlativo, as certificadosmasivos.asp; records not found are skipped. */
  masivos(clienteId: number, maestroIds: readonly number[]): Promise<Certificado[]>;
  imagen(clienteId: number, nombre: string): Promise<Buffer>;
}

export function createCertificadosService(
  repository: CertificadosRepository,
  plantillas: PlantillasStore,
  ahora: () => Date = () => new Date(),
): CertificadosService {
  const emisorDe = async (clienteId: number) =>
    (await repository.emisor(clienteId)) ?? { nombre: '', rut: '' };

  function armar(
    todas: Plantillas,
    clienteId: number,
    emisor: { nombre: string; rut: string },
    datos: DatosCertificado,
    tipo: TipoCertificado,
    hoy: Date,
  ): Certificado {
    const plantilla = todas.clientes[String(clienteId)];
    const campos = camposParrafo(datos);
    return {
      tipo,
      fecha: fechaEnPalabras(hoy),
      emisor,
      encabezado: plantilla?.encabezado ?? null,
      nroFactura: datos.NroFactura === null ? '' : String(datos.NroFactura),
      nroOperacion: valor(datos.NroOperacion),
      razonSocialCliente: campos.razonSocialCliente,
      rutCliente: campos.rutCliente,
      vencimiento: vencimientoEnPalabras(datos.VencimientoContrato),
      vehiculo: {
        tipo: campos.tipoVehiculo,
        marca: campos.marca,
        modelo: campos.modelo,
        color: mayusculas(datos.Color),
        ppu: ppuConDigito(mayusculas(datos.PPU)),
      },
      parrafos:
        tipo === 'tag'
          ? (plantilla?.parrafosTag ?? todas.parrafosTag).map((p) => llenarParrafo(p, campos))
          : [],
      firmas: plantilla?.firmas?.[tipo] ?? [],
    };
  }

  return {
    async emitir(clienteId, tipo, maestroId) {
      const todas = await plantillas.leer();
      // The SP filters by client: a record of another client is not found.
      const datos = await repository.datos(clienteId, maestroId);
      if (!datos) throw new NotFoundError('No se encontró el registro del certificado.');
      const emisor = await emisorDe(clienteId);
      const hoy = ahora();
      await repository.sumarCorrelativo(
        clienteId,
        Number(new Intl.DateTimeFormat('en', { timeZone: ZONA, year: 'numeric' }).format(hoy)),
      );
      return armar(todas, clienteId, emisor, datos, tipo, hoy);
    },

    async masivos(clienteId, maestroIds) {
      const [todas, emisor] = await Promise.all([plantillas.leer(), emisorDe(clienteId)]);
      const hoy = ahora();
      const certificados: Certificado[] = [];
      // One record at a time: at most 120 short queries, without taking the whole pool.
      for (const maestroId of maestroIds) {
        const datos = await repository.datos(clienteId, maestroId);
        if (!datos) continue;
        for (const tipo of TIPOS_MASIVOS) {
          certificados.push(armar(todas, clienteId, emisor, datos, tipo, hoy));
        }
      }
      return certificados;
    },

    async imagen(clienteId, nombre) {
      const todas = await plantillas.leer();
      if (!imagenesDe(todas.clientes[String(clienteId)]).has(nombre.toLowerCase())) {
        throw new NotFoundError('Imagen no encontrada');
      }
      return plantillas.imagen(nombre);
    },
  };
}
