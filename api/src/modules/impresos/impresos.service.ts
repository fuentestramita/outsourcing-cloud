import { NotFoundError } from '../../shared/errors.js';
import type { DatosImpresosStore } from './impresos.datos.js';
import type {
  DatosImpresoAlzamiento,
  DatosImpresoMeraTenencia,
  DatosImpresoTransferencia,
  DatosSolicitudPrimeraInscripcion,
  ImpresosRepository,
} from './impresos.repository.js';
import type { DatosImpresos, DocumentoImpreso, Impreso } from './impresos.schemas.js';

type Valor = string | number | null | undefined;

/** VBScript joined Null as empty text: the same here. */
const t = (valor: Valor): string =>
  valor === null || valor === undefined ? '' : String(valor).trim();

/** formatNumber(chkEmpty(x, 0), 0) of the ASP: thousands with dot, no decimals. */
export const monto = (valor: number | null): string =>
  Math.round(valor ?? 0).toLocaleString('es-CL', { maximumFractionDigits: 0 });

/** "valor(unidad)", or the value alone without unit, as the ASP. */
const conUnidad = (valor: Valor, unidad: Valor) =>
  t(unidad) ? `${t(valor)}(${t(unidad)})` : t(valor);

/** The ASP cut the brand at 18 characters in the Solicitud boxes. */
const marcaCorta = (marca: Valor) => t(marca).slice(0, 18);

/**
 * TGR23 payment date: day 12 of next month, with the spaces of the ASP (printed inside <pre> on the
 * pre-printed form). The month is the Chilean one, not the server's.
 */
export function fechaPagoTgr23(ahora: Date): string {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(ahora);
  const ano = Number(partes.find((p) => p.type === 'year')?.value);
  const mes = Number(partes.find((p) => p.type === 'month')?.value);
  const siguiente = mes === 12 ? { mes: 1, ano: ano + 1 } : { mes: mes + 1, ano };
  return `12${' '.repeat(7)}${siguiente.mes}${' '.repeat(15)}${siguiente.ano}`;
}

const solicitante = (datos: DatosImpresos) => ({
  solicitanteNombre: datos.solicitante.nombre,
  solicitanteDomicilio: datos.solicitante.domicilio,
  solicitanteRun: datos.solicitante.run,
  solicitanteTelefono: datos.solicitante.telefono,
});

function solicitudPrimeraInscripcion(d: DatosSolicitudPrimeraInscripcion, datos: DatosImpresos) {
  return {
    fechaHoy: d.FechaHoy,
    tipoVehiculo: t(d.TipoVehiculo),
    marca: marcaCorta(d.Marca),
    anoFabricacion: t(d.AnoFabricacion),
    modelo: t(d.Modelo),
    color: t(d.Color),
    carga: conUnidad(d.Carga, d.UnidadCarga),
    nroMotor: t(d.NroMotor),
    nroChasis: t(d.NroChasis),
    nroSerie: t(d.NroSerieVIN),
    nroEjes: t(d.NroEjesDisponibles),
    carroceria: t(d.Carroceria),
    pesoBruto: conUnidad(d.PesoBruto, d.UnidadPeso),
    potenciaMotor: conUnidad(d.PotenciaMotor, d.UnidadPotencia),
    traccion: t(d.Traccion),
    combustible: t(d.Combustible),
    razonSocialAdquirente: t(d.NombreRazonSocialAdquirente),
    rutAdquirente: t(d.RutAdquirente),
    domicilioAdquirente: `${t(d.DireccionAdquirente)} ${t(d.NumeroDireccionAdquirente)} ${t(d.ComplementoDireccionAdquirente)}`,
    comunaCiudadAdquirente: `${t(d.ComunaAdquirente)}, ${t(d.CiudadAdquirente)}`,
    ...solicitante(datos),
    tipoDocumento: t(d.TipoDocumento),
    naturalezaAdquisicion: t(d.NaturalezaAdquisicion),
    nroDocumento: t(d.NroDocumento),
    lugarFechaDocumento: `${t(d.LugarDocumento)}, ${t(d.FechaDocumento)}`,
    emisorDocumento: t(d.EmisorDocumento),
    rutEmisorDocumento: t(d.RutEmisorDocumento),
    acreedor: t(d.Acreedor),
    precioVenta: monto(d.PrecioVenta),
  };
}

const vendedorYAdquirente = (d: DatosImpresoTransferencia) => ({
  razonSocialPropietario: t(d.NombreRazonSocialPropietarioActual),
  rutPropietario: t(d.RutPropietarioActual),
  razonSocialAdquirente: t(d.NombreRazonSocialAdquirente),
  rutAdquirente: t(d.RutAdquirente),
});

function solicitudTransferencia(d: DatosImpresoTransferencia, datos: DatosImpresos) {
  return {
    ppu: t(d.PPU),
    fechaHoy: d.FechaHoy,
    tipoVehiculo: t(d.TipoVehiculo),
    marca: marcaCorta(d.Marca),
    anoFabricacion: t(d.AnoFabricacion),
    modelo: t(d.Modelo),
    color: t(d.Color),
    nroSerieVin: t(d.NroSerieVin),
    nroMotor: t(d.NroMotor),
    nroChasis: t(d.NroChasis),
    ...vendedorYAdquirente(d),
    domicilioAdquirente: `${t(d.DireccionAdquirente)} ${t(d.NumeroDireccionAdquirente)} ${t(d.ComplementoDireccionAdquirente)}`,
    comunaCiudadAdquirente: `${t(d.ComunaAdquirente)}, ${t(d.CiudadAdquirente)}`,
    ...solicitante(datos),
    tipoDocumento: t(d.TipoDocumento),
    nroDocumento: t(d.NroDocumento),
    lugarFechaDocumento: `${t(d.LugarDocumento)}, ${t(d.FechaDocumento)}`,
    emisorDocumento: t(d.EmisorDocumento),
    rutEmisorDocumento: t(d.RutEmisorDocumento),
    precioVenta: monto(d.PrecioVenta),
  };
}

function tgr23(d: DatosImpresoTransferencia, ahora: Date) {
  // printTGR23.asp: the tax is 1.5% of the higher of sale price and fiscal value.
  const precio = d.PrecioVenta ?? 0;
  const avaluo = d.AvaluoFiscal ?? 0;
  const base = precio > avaluo ? precio : avaluo;
  return {
    fechaPago: fechaPagoTgr23(ahora),
    tipoVehiculo: t(d.TipoVehiculo),
    marca: t(d.Marca),
    modelo: t(d.Modelo),
    anoFabricacion: t(d.AnoFabricacion),
    ppu: t(d.PPU),
    nroMotor: t(d.NroMotor),
    nroChasis: t(d.NroChasis),
    precioVenta: monto(d.PrecioVenta),
    avaluoFiscal: monto(d.AvaluoFiscal),
    ...vendedorYAdquirente(d),
    direccionPropietario: t(d.DireccionPropietarioActual),
    numeroPropietario: t(d.NumeroDireccionPropietarioActual),
    complementoPropietario: t(d.ComplementoDireccionPropietarioActual),
    comunaPropietario: t(d.ComunaPropietarioActual),
    direccionAdquirente: t(d.DireccionAdquirente),
    numeroAdquirente: t(d.NumeroDireccionAdquirente),
    complementoAdquirente: t(d.ComplementoDireccionAdquirente),
    comunaAdquirente: t(d.ComunaAdquirente),
    baseImpuesto: monto(base),
    impuesto: monto((base * 1.5) / 100),
  };
}

function solicitudAlzamiento(d: DatosImpresoTransferencia, datos: DatosImpresos) {
  return {
    ppu: t(d.PPU),
    tipoVehiculo: t(d.TipoVehiculo),
    marca: t(d.Marca),
    anoFabricacion: t(d.AnoFabricacion),
    modelo: t(d.Modelo),
    color: t(d.Color),
    nroMotor: t(d.NroMotor),
    nroChasis: t(d.NroChasis),
    nroVin: t(d.NroSerieVin),
    razonSocialPropietario: t(d.NombreRazonSocialPropietarioActual),
    rutPropietario: t(d.RutPropietarioActual),
    ...solicitante(datos),
    repertorio: t(d.NroSolicitudMT),
    oficina: t(d.OficinaSolicitudMT),
    ano: t(d.FechaSolicitudMT).slice(-4),
    tipoDocumento: t(d.TipoDocumento),
    nroDocumento: t(d.NroDocumento),
    lugarFechaDocumento: `${t(d.LugarDocumento)} - ${t(d.FechaDocumento)}`,
    emisorDocumento: t(d.EmisorDocumento),
    comentario: t(d.Comentario),
  };
}

/** printAlzamiento.asp: the seller is the active client; the document block was hidden from the form. */
function alzamiento(
  d: DatosImpresoAlzamiento,
  cliente: { nombre: string; rut: string },
  datos: DatosImpresos,
) {
  return {
    ppu: t(d.PPU),
    tipoVehiculo: t(d.TipoVehiculo),
    marca: t(d.Marca),
    anoFabricacion: t(d.AnoFabricacion),
    modelo: t(d.Modelo),
    color: t(d.Color),
    nroMotor: t(d.NroMotor),
    nroChasis: t(d.NroChasis),
    nroVin: t(d.NroVin),
    razonSocialVendedor: cliente.nombre,
    rutVendedor: cliente.rut,
    ...solicitante(datos),
    repertorio: t(d.NroSolicitudMT),
    oficina: t(d.OficinaSolicitudMT),
    ano: t(d.FechaSolicitudMT).slice(-4),
    comentario: t(d.Comentario),
  };
}

function solicitudMeraTenencia(d: DatosImpresoMeraTenencia, datos: DatosImpresos) {
  return {
    oficina: t(d.Oficina),
    nroOperacion: t(d.NroOperacion),
    ppu: t(d.PPU),
    nroMotor: t(d.NroMotor),
    nroChasis: t(d.NroChasis),
    razonSocialPropietario: t(d.NombreRazonSocialPropietarioActual),
    rutPropietario: t(d.RutPropietarioActual),
    tituloMeraTenencia: t(d.TituloMeraTenencia),
    calidadMeroTenedor: t(d.CalidadMeroTenedor),
    rutMeroTenedor: t(d.RutMeroTenedor),
    nombreMeroTenedor: t(d.NombreRazonSocialMeroTenedor),
    ...solicitante(datos),
    solicitanteComuna: datos.solicitante.comuna,
    solicitanteMail: datos.solicitante.mail,
    tipoEscritura: t(d.TipoDocumento),
    naturaleza: t(d.NaturalezaDoc),
    repertorio: t(d.NroDocumento),
    fechaEscritura: t(d.FechaDocumento),
    lugarEscritura: t(d.LugarDocumento),
    notario: t(d.Notario),
    observaciones: t(d.Observaciones),
    derechoInscripcion: datos.meraTenencia.derechoInscripcion,
    total: datos.meraTenencia.total,
  };
}

export function createImpresosService(
  repo: ImpresosRepository,
  store: DatosImpresosStore,
  ahora: () => Date = () => new Date(),
) {
  const noExiste = () => new NotFoundError('No hay datos para imprimir');

  return {
    async generar(
      clienteId: number,
      documento: DocumentoImpreso,
      maestroId: number,
    ): Promise<Impreso> {
      const datos = await store.leer();
      const base = { documento, notarios: [], notarioId: null };

      if (documento === 'alzamiento') {
        const d = await repo.alzamiento(clienteId, maestroId);
        if (!d) throw noExiste();
        return { ...base, campos: alzamiento(d, await repo.cliente(clienteId), datos) };
      }

      if (documento === 'solicitudMeraTenencia') {
        const d = await repo.meraTenencia(clienteId, maestroId);
        if (!d) throw noExiste();
        return { ...base, campos: solicitudMeraTenencia(d, datos) };
      }

      if (documento === 'solicitudPrimeraInscripcion') {
        const d = await repo.primeraInscripcion(clienteId, maestroId);
        if (!d) throw noExiste();
        return { ...base, campos: solicitudPrimeraInscripcion(d, datos) };
      }

      const d = await repo.transferencia(clienteId, maestroId);
      if (!d) throw noExiste();
      switch (documento) {
        case 'solicitudTransferencia':
          return { ...base, campos: solicitudTransferencia(d, datos) };
        case 'solicitudAlzamiento':
          return { ...base, campos: solicitudAlzamiento(d, datos) };
        case 'tgr23': {
          // The ASP preselected the record's notary only if it was one of its fixed ones.
          const notarioId = datos.notarios.some((n) => n.id === d.NotarioID) ? d.NotarioID : null;
          return { documento, campos: tgr23(d, ahora()), notarios: datos.notarios, notarioId };
        }
      }
    },
  };
}

export type ImpresosService = ReturnType<typeof createImpresosService>;
