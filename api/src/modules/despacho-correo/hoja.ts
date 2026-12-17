import { ppuConDigito } from '../../shared/ppu.js';
import type { DespachoRow } from './despacho-correo.repository.js';

/** One printed dispatch sheet of printDespachoCorreo.asp. */
export interface HojaDespacho {
  id: number;
  tipoSolicitudId: string;
  /** Clientes.Cliente, the bank on the top left. */
  banco: string;
  /** PPU with check digit, as prnPPUDV. */
  ppu: string;
  /** "N° Entrega": correlative/year, as the ASP even when empty. */
  entrega: string;
  tipoSolicitud: string;
  /** Code printed as barcode (the Padrón code when the sheet is for the Padrón). */
  codigo: string;
  cliente: string;
  nroOperacion: string;
  direccion: string;
  contacto: string;
  telefono: string;
  documentos: string[];
}

type Tipo = 'P' | 'T' | 'Z';
type Marca = {
  [K in keyof DespachoRow]: DespachoRow[K] extends boolean ? K : never;
}[keyof DespachoRow];

/**
 * Documents of the sheet, in the order the ASP lists them, with its texts, and the products
 * whose branch reads each mark.
 */
const DOCUMENTOS: readonly { campo: Marca; texto: string; tipos: readonly Tipo[] }[] = [
  { campo: 'chkFotocopiaLegalizada', texto: 'fotocopia de factura', tipos: ['P'] },
  { campo: 'chkFotocopiaLegalizadaDI', texto: 'fotocopia legalizada de D.I.', tipos: ['P'] },
  { campo: 'chkSolicitudPrimera', texto: 'Solicitud de 1a. Inscripcion', tipos: ['P'] },
  { campo: 'chkCertificadoLeasing', texto: 'Certificado de Leasing/TAG', tipos: ['P', 'T'] },
  {
    campo: 'chkCertificadoCombustibles',
    texto: 'Certificado Combustibles',
    tipos: ['P', 'T', 'Z'],
  },
  { campo: 'chkContratoTelevia', texto: 'Contrato de Televia', tipos: ['P'] },
  { campo: 'chkConvenioPAC', texto: 'Convenio PAC', tipos: ['P'] },
  { campo: 'chkDispositivoTelevia', texto: 'Dispositivo de Televia', tipos: ['P'] },
  { campo: 'chkContratoLeasing', texto: 'Contrato de Leasing', tipos: ['P', 'Z'] },
  { campo: 'chkPadron', texto: 'Padron', tipos: ['P', 'T'] },
  { campo: 'SolicitudTransferencia', texto: 'Solicitud de Transferencia', tipos: ['T'] },
  { campo: 'SolicitudAlzamiento', texto: 'Solicitud de Alzamiento', tipos: ['T'] },
  { campo: 'FacturaTransferencia', texto: 'Factura de Transferencia', tipos: ['T'] },
  {
    campo: 'CertificadoAnotacionesVigentes',
    texto: 'Certificado de Anotaciones Vigentes',
    tipos: ['T'],
  },
  { campo: 'PagoF23TGR', texto: 'Pago de F23 TGR', tipos: ['T'] },
  { campo: 'BoletaNotaria', texto: 'Boleta de Notaria', tipos: ['T'] },
  { campo: 'CesionDerechos', texto: 'Cesion de Derechos', tipos: ['P', 'T'] },
  { campo: 'PendienteContrato', texto: 'Pendiente Contrato', tipos: ['P'] },
  {
    campo: 'PendienteAnotacionMeratenencia',
    texto: 'Pediente Anotación Meratenencia',
    tipos: ['P'],
  },
  { campo: 'DespachoExterno', texto: 'Despacho Externo', tipos: ['P'] },
  {
    campo: 'FotocopiaLegalizadaNotaCredito',
    texto: 'Fotocopia de Nota de Crédito',
    tipos: ['P'],
  },
  {
    campo: 'FotocopiaLegalizadaCert5594',
    texto: 'Fotocopia legalizada de cert. de cumplimiento ds 55/94',
    tipos: ['P'],
  },
  { campo: 'FotocopiaRUTBanco', texto: 'Fotocopia RUT Banco', tipos: ['P', 'T'] },
  { campo: 'Cuponeras', texto: 'Cuponera', tipos: ['Z'] },
  { campo: 'Escrituras', texto: 'Escritura', tipos: ['Z'] },
  { campo: 'Modificacion', texto: 'Modificación', tipos: ['Z'] },
  { campo: 'chkDetalleValores', texto: 'Detalle Valores', tipos: ['P', 'T', 'Z'] },
  { campo: 'chkCompraventa', texto: 'Compraventa', tipos: ['P', 'T', 'Z'] },
  { campo: 'chkOrdenJudicial', texto: 'Orden judicial', tipos: ['P', 'T', 'Z'] },
  { campo: 'InformativoSeguro', texto: 'Informativo Seguro', tipos: ['P', 'T'] },
];

const t = (valor: string | number | null) => (valor === null ? '' : String(valor).trim());

const esTipo = (tipo: string): tipo is Tipo => tipo === 'P' || tipo === 'T' || tipo === 'Z';

/** "Domicilio Número Complemento,Comuna - Ciudad", as the ASP joins it. */
const direccion = (
  partes: [string | null, string | null, string | null, string | null, string | null],
) => {
  const [calle, numero, complemento, comuna, ciudad] = partes.map(t);
  return `${String(calle)} ${String(numero)} ${String(complemento)},${String(comuna)} - ${String(ciudad)}`
    .replace(/ +/g, ' ')
    .trim();
};

function documentos(r: DespachoRow, tipo: Tipo): string[] {
  const lista: string[] = [];
  if (tipo === 'P' && r.chkPlacas) lista.push(`Placa Patente Unica ${t(r.NroPlacas)} Latas`);
  const unidades = [r.chk1U, r.chk2U, r.chk3U, r.chk4U].flatMap((u, i) =>
    u ? [`${String(i + 1)}u.`] : [],
  );
  for (const doc of DOCUMENTOS) {
    if (doc.tipos.includes(tipo) && r[doc.campo]) lista.push(doc.texto);
    // The DS 55/94 line goes right after the D.I. copy, as in the ASP.
    if (doc.campo === 'chkFotocopiaLegalizadaDI' && tipo === 'P' && unidades.length > 0) {
      lista.push(`Certificado DS 55/94 / Homologacion ${unidades.join(' ')}`);
    }
  }
  return lista;
}

/** Recipient block: the client, or for a Transferencia with Cesión de Derechos the buyer. */
function destinatario(r: DespachoRow, tipo: Tipo) {
  if (tipo === 'T' && r.CesionDerechos) {
    return {
      cliente: t(r.NombreRazonSocialAdquirente).toUpperCase(),
      direccion: direccion([
        r.DireccionAdquirente,
        r.NumeroDireccionAdquirente,
        r.ComplementoDireccionAdquirente,
        r.ComunaAdquirente,
        r.CiudadAdquirente,
      ]).toUpperCase(),
    };
  }
  const cliente = t(r.RazonSocialCliente);
  const dir = direccion([
    r.DomicilioCliente,
    r.NumDomicilioCliente,
    r.ComplementoCliente,
    r.ComunaCliente,
    r.CiudadCliente,
  ]);
  return tipo === 'T'
    ? { cliente: cliente.toUpperCase(), direccion: dir.toUpperCase() }
    : { cliente, direccion: dir };
}

/**
 * Builds a sheet with the rules of printDespachoCorreo.asp. Other products (the ASP has no
 * branch for them) get the header only, without recipient or documents.
 */
export function aHoja(r: DespachoRow): HojaDespacho {
  const tipo = r.TipoSolicitudID;
  const conDatos = esTipo(tipo);
  const datos = conDatos ? destinatario(r, tipo) : { cliente: '', direccion: '' };
  return {
    id: r.MaestroID,
    tipoSolicitudId: tipo,
    banco: t(r.Cliente),
    ppu: ppuConDigito(r.PPU?.trim()),
    entrega: `${t(r.CorrelativoEntrega)}/${t(r.AnoCorrelativo)}`,
    tipoSolicitud: t(r.TipoSolicitud),
    codigo: t(r.ImprimirParaDespachoPadron ? r.CodigoDespachoPadron : r.codigodespachocorreo),
    cliente: datos.cliente,
    nroOperacion: conDatos ? t(r.NroOperacion) : '',
    direccion: datos.direccion,
    contacto: conDatos ? t(r.Contacto) : '',
    telefono: conDatos ? t(r.TelefonoContacto) : '',
    documentos: conDatos ? documentos(r, tipo) : [],
  };
}
