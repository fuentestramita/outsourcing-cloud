import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  datos: 'spTraeDatosReingresoMeraTenencia_v2',
  guardar: 'spInsertReingresoMeraTenencia',
  cliente: 'spGetDatosCliente',
  titulos: 'spListaTituloMeraTenencia',
  calidades: 'spCalidadMeroTenedor',
  tiposDocumento: 'spListaTipoDocumentos',
  naturalezas: 'spNaturalezaDocumento',
  notarios: 'spListaNotarios',
  ciudades: 'spCMBCiudades',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const bit = z.boolean().nullable();
const numero = z.coerce.number().nullable();

// spTraeDatosReingresoMeraTenencia_v2 (db/scripts/043).
const filaDatos = z.object({
  DesdeTransferencia: z.boolean(),
  MaestroID: z.coerce.number().int(),
  PPU: texto,
  PPUDV: texto,
  NroDocumento: numero,
  RutPropietarioActual: texto,
  NombreRazonSocialPropietarioActual: texto,
  TituloMeraTenenciaID: numero,
  CalidadMeraTenenciaID: numero,
  RutMeroTenedor: texto,
  NombreRazonSocialMeroTenedor: texto,
  RutSolicitante: texto,
  TelefonoSolicitante: texto,
  TipoDocumentoID: numero,
  NaturalezaDocumentoID: numero,
  FechaDocumento: texto,
  LugarDocumentoID: numero,
  AutorizanteDocumentoID: numero,
  Tribunal: texto,
  AnoCausa: numero,
  FechaIngresoRNVM: texto,
  Folio: numero,
  EstadoRNVMID: numero,
  FechaRecepcionBanco: texto,
  Comentario: texto,
  URLPdf: texto,
  FechaAnotacion: texto,
  NroOperacion: texto,
  Origen: texto,
  EnviadoRegistro: bit,
  CorrelativoEntrega: numero,
  FechaDigitado: texto,
  EnviarRegistro: bit,
  ReenviarLimbo: bit,
  ObservacionesLimbo: texto,
  AnoFiltro: numero,
});

export type ReingresoMeraTenenciaRow = z.infer<typeof filaDatos>;

const filaCliente = z.object({
  RutCliente: texto,
  Cliente: texto,
  Direccion: texto,
  Numero: texto,
  Complemento: texto,
  Comuna: texto,
  Ciudad: texto,
});

/** Data of the client (spGetDatosCliente): the "propietario actual" of a new form. */
export interface DatosCliente {
  rut: string;
  nombre: string;
  direccion: string | null;
  numero: string | null;
  complemento: string | null;
  comuna: string | null;
  ciudad: string | null;
}

export interface Opcion {
  id: number;
  nombre: string;
}

export interface Catalogos {
  titulos: Opcion[];
  calidades: Opcion[];
  tiposDocumento: Opcion[];
  naturalezas: Opcion[];
  notarios: Opcion[];
  ciudades: Opcion[];
}

/** What spInsertReingresoMeraTenencia stores; empty values go as null (chkEmpty of the ASP). */
export interface GuardarReingresoMeraTenencia {
  /** -1 = new. */
  id: number;
  clienteId: number;
  ppu: string;
  nroDocumento: number | null;
  rutPropietario: string | null;
  razonSocialPropietario: string | null;
  direccion: string | null;
  numeroDireccion: string | null;
  complemento: string | null;
  comuna: string | null;
  ciudad: string | null;
  tituloMeraTenenciaId: number;
  calidadMeroTenedorId: number;
  rutMeroTenedor: string | null;
  razonSocialMeroTenedor: string | null;
  rutSolicitante: string | null;
  telefonoSolicitante: string | null;
  tipoDocumentoId: number;
  naturalezaDocumentoId: number;
  fechaDocumento: string | null;
  lugarDocumentoId: string | null;
  notarioId: number;
  tribunal: string | null;
  anoCausa: number | null;
  fechaIngresoRnvm: string | null;
  folio: number | null;
  estadoId: number;
  fechaRecepcionBanco: string | null;
  observaciones: string | null;
  pdf: string;
  fechaAnotacion: string | null;
  nroOperacion: string | null;
  origen: string | null;
  anulaEnvioRegistro: boolean;
  enviarRegistro: boolean;
  correlativo: number | null;
  reenviarLimbo: boolean | null;
  observacionesLimbo: string | null;
  ppuDv: string | null;
  anoFiltro: number;
}

export interface ReingresoMeraTenenciaRepository {
  /** The Reingreso MT of the client with that PPU or, without one, its Transferencia. */
  datos(clienteId: number, ppu: string): Promise<ReingresoMeraTenenciaRow | null>;
  cliente(clienteId: number): Promise<DatosCliente | null>;
  catalogos(): Promise<Catalogos>;
  guardar(datos: GuardarReingresoMeraTenencia): Promise<number>;
}

const statusId = z.object({ Status: z.coerce.number().int().positive() });

function lista(id: string, nombre: string) {
  const fila = z.object({ [id]: z.coerce.number().int(), [nombre]: texto });
  return (proc: string, rows: unknown[]): Opcion[] =>
    rows.map((value) => {
      const f = parseRow(proc, fila, value);
      return { id: Number(f[id]), nombre: String(f[nombre] ?? '').trim() };
    });
}

const listaTitulos = lista('TituloMeraTenenciaID', 'TituloMeraTenencia');
const listaCalidades = lista('CalidadMeroTenedorID', 'CalidadMeroTenedor');
const listaTipos = lista('TipoDocumentoID', 'TipoDocumento');
const listaNaturalezas = lista('NaturalezaDocID', 'NaturalezaDoc');
const listaNotarios = lista('NotarioID', 'Notario');
const listaCiudades = lista('Valor', 'Texto');

export function createReingresoMeraTenenciaRepository(
  db: ProcExecutor,
): ReingresoMeraTenenciaRepository {
  const leer = async (proc: string) => (await execProc<unknown>(db, proc, {})).rows;

  return {
    async datos(clienteId, ppu) {
      const { rows } = await execProc<unknown>(db, PROC.datos, {
        ClienteID: { type: ID, value: clienteId },
        PPU: { type: sql.VarChar(8), value: ppu },
      });
      const fila = rows[0];
      return fila === undefined ? null : parseRow(PROC.datos, filaDatos, fila);
    },

    async cliente(clienteId) {
      const { rows } = await execProc<unknown>(db, PROC.cliente, {
        ClienteID: { type: ID, value: clienteId },
      });
      const fila = rows[0];
      if (fila === undefined) return null;
      const c = parseRow(PROC.cliente, filaCliente, fila);
      return {
        rut: (c.RutCliente ?? '').trim(),
        nombre: (c.Cliente ?? '').trim(),
        direccion: c.Direccion,
        numero: c.Numero,
        complemento: c.Complemento,
        comuna: c.Comuna,
        ciudad: c.Ciudad,
      };
    },

    async catalogos() {
      const [titulos, calidades, tiposDocumento, naturalezas, notarios, ciudades] =
        await Promise.all([
          leer(PROC.titulos),
          leer(PROC.calidades),
          leer(PROC.tiposDocumento),
          leer(PROC.naturalezas),
          leer(PROC.notarios),
          leer(PROC.ciudades),
        ]);
      return {
        titulos: listaTitulos(PROC.titulos, titulos),
        calidades: listaCalidades(PROC.calidades, calidades),
        tiposDocumento: listaTipos(PROC.tiposDocumento, tiposDocumento),
        naturalezas: listaNaturalezas(PROC.naturalezas, naturalezas),
        notarios: listaNotarios(PROC.notarios, notarios),
        ciudades: listaCiudades(PROC.ciudades, ciudades),
      };
    },

    async guardar(d) {
      const { output } = await execProc(
        db,
        PROC.guardar,
        {
          ClienteID: { type: ID, value: d.clienteId },
          MaestroID: { type: ID, value: d.id },
          PPU: { type: sql.VarChar(8), value: d.ppu },
          NroDocumento: { type: ID, value: d.nroDocumento },
          TipoSolicitudID: { type: sql.VarChar(1), value: 'D' },
          RutPropietarioActual: { type: sql.VarChar(13), value: d.rutPropietario },
          NombreRazonSocialPropietarioActual: {
            type: sql.VarChar(500),
            value: d.razonSocialPropietario,
          },
          DireccionPropietarioActual: { type: sql.VarChar(255), value: d.direccion },
          NumeroDireccionPropietarioActual: { type: sql.VarChar(10), value: d.numeroDireccion },
          ComplementoDireccionPropietarioActual: { type: sql.VarChar(128), value: d.complemento },
          ComunaPropietarioActual: { type: sql.VarChar(255), value: d.comuna },
          CiudadPropietarioActual: { type: sql.VarChar(255), value: d.ciudad },
          TituloMeraTenenciaID: { type: ID, value: d.tituloMeraTenenciaId },
          CalidadMeraTenenciaID: { type: ID, value: d.calidadMeroTenedorId },
          RutMeroTenedor: { type: sql.VarChar(13), value: d.rutMeroTenedor },
          NombreRazonSocialMeroTenedor: { type: sql.VarChar(500), value: d.razonSocialMeroTenedor },
          RutSolicitante: { type: sql.VarChar(13), value: d.rutSolicitante },
          TelefonoSolicitante: { type: sql.VarChar(50), value: d.telefonoSolicitante },
          TipoDocumento: { type: ID, value: d.tipoDocumentoId },
          NaturalezaDocumentoID: { type: ID, value: d.naturalezaDocumentoId },
          FechaDocumento: { type: sql.VarChar(10), value: d.fechaDocumento },
          LugarDocumentoID: { type: sql.VarChar(255), value: d.lugarDocumentoId },
          AutorizanteDocumentoID: { type: ID, value: d.notarioId },
          Tribunal: { type: sql.VarChar(255), value: d.tribunal },
          AnoCausa: { type: sql.SmallInt, value: d.anoCausa },
          FechaIngresoRNVM: { type: sql.VarChar(10), value: d.fechaIngresoRnvm },
          Folio: { type: ID, value: d.folio },
          EstadoRNVMID: { type: ID, value: d.estadoId },
          FechaRecepcionBanco: { type: sql.VarChar(10), value: d.fechaRecepcionBanco },
          Observaciones: { type: sql.VarChar(1024), value: d.observaciones },
          URLPdf: { type: sql.VarChar(1024), value: d.pdf },
          FechaAnotacion: { type: sql.VarChar(10), value: d.fechaAnotacion },
          NroOperacion: { type: sql.VarChar(15), value: d.nroOperacion },
          Origen: { type: sql.VarChar(10), value: d.origen },
          EnviadoRegistro: { type: sql.Bit, value: d.anulaEnvioRegistro },
          EnviarRegistro: { type: sql.Bit, value: d.enviarRegistro },
          Correlativo: { type: sql.Int, value: d.correlativo },
          ReenviarLimbo: { type: sql.Bit, value: d.reenviarLimbo },
          ObservacionesLimbo: { type: sql.VarChar(50), value: d.observacionesLimbo },
          PPUDV: { type: sql.VarChar(1), value: d.ppuDv },
          cboAnoFiltro: { type: sql.Int, value: d.anoFiltro },
        },
        { Status: ID },
      );
      return parseRow(PROC.guardar, statusId, output).Status;
    },
  };
}
