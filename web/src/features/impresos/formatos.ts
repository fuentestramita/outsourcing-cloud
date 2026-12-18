import type { DocumentoImpreso, NotarioImpreso } from './api';

/**
 * Where each value goes on the official form: the positions in pixels of printSolicitud.asp,
 * printSolicitudTransfer.asp, printTGR23.asp and printAlzamientoTransferencia.asp, unchanged so the
 * text falls in the same boxes of the paper.
 */
export interface Posicion {
  top: number;
  left: number;
  texto: string;
  /** Alzamiento: the observations use the smaller letter of the Solicitudes. */
  chico?: boolean;
}

export type Estilo = 'solicitud' | 'tgr23' | 'alzamiento';

export interface Formato {
  titulo: string;
  estilo: Estilo;
  /** Blank official form behind the text; the TGR23 prints on pre-printed paper. */
  fondo?: { nombre: string; alto: number };
  /** Solicitudes: free observations typed before printing, as the ASP. */
  observacion?: boolean;
  /** TGR23: notary chosen before printing, as the ASP. */
  conNotario?: boolean;
  posiciones: (c: (campo: string) => string, notario: NotarioImpreso | null) => Posicion[];
}

/**
 * RUT one character per box: the ASP put a different number of spaces between the characters of
 * each box row, so it is kept per form.
 */
export function rutEnCasillas(rut: string, espacios: readonly number[]): string {
  return Array.from(rut.slice(0, espacios.length + 1))
    .map((caracter, i) => caracter + '\u00a0'.repeat(espacios[i] ?? 0))
    .join('')
    .trimEnd();
}

const RUT_ADQUIRENTE = [5, 5, 5, 5, 4, 3, 4, 5, 5] as const;
const RUT_PROPIETARIO = [5, 5, 6, 5, 6, 3, 3, 4, 4] as const;

type Campo = (campo: string) => string;

const solicitante = (c: Campo, leftNombre: number, left: number, leftFono: number): Posicion[] => [
  { top: 725, left: leftNombre, texto: c('solicitanteNombre') },
  { top: 750, left, texto: c('solicitanteDomicilio') },
  { top: 778, left, texto: c('solicitanteRun') },
  { top: 778, left: leftFono, texto: c('solicitanteTelefono') },
];

const solicitudPrimeraInscripcion: Formato = {
  titulo: 'Solicitud de Primera Inscripción',
  estilo: 'solicitud',
  fondo: { nombre: 'solicitud.jpg', alto: 1158 },
  observacion: true,
  posiciones: (c) => [
    { top: 137, left: 480, texto: c('fechaHoy') },
    { top: 212, left: 50, texto: c('tipoVehiculo') },
    { top: 212, left: 268, texto: c('marca') },
    { top: 212, left: 425, texto: c('anoFabricacion') },
    { top: 212, left: 500, texto: c('modelo') },
    { top: 244, left: 50, texto: c('color') },
    { top: 244, left: 280, texto: c('carga') },
    { top: 244, left: 416, texto: c('nroMotor') },
    { top: 242, left: 602, texto: c('nroChasis') },
    { top: 273, left: 50, texto: c('nroSerie') },
    { top: 273, left: 280, texto: c('nroEjes') },
    { top: 273, left: 420, texto: c('carroceria') },
    { top: 312, left: 10, texto: c('pesoBruto') },
    { top: 312, left: 188, texto: c('potenciaMotor') },
    { top: 312, left: 280, texto: c('traccion') },
    { top: 335, left: 160, texto: c('combustible') },
    { top: 515, left: 50, texto: c('razonSocialAdquirente') },
    { top: 515, left: 446, texto: rutEnCasillas(c('rutAdquirente'), RUT_ADQUIRENTE) },
    { top: 580, left: 50, texto: c('domicilioAdquirente') },
    { top: 580, left: 430, texto: c('comunaCiudadAdquirente') },
    ...solicitante(c, 40, 50, 285),
    { top: 838, left: 190, texto: c('tipoDocumento') },
    { top: 865, left: 190, texto: c('naturalezaAdquisicion') },
    { top: 890, left: 190, texto: c('nroDocumento') },
    { top: 920, left: 190, texto: c('lugarFechaDocumento') },
    { top: 953, left: 190, texto: c('emisorDocumento') },
    { top: 984, left: 190, texto: c('rutEmisorDocumento') },
    { top: 1005, left: 190, texto: c('acreedor') },
    { top: 1070, left: 70, texto: c('precioVenta') },
    { top: 1060, left: 150, texto: 'X' },
  ],
};

const solicitudTransferencia: Formato = {
  titulo: 'Solicitud de Transferencia',
  estilo: 'solicitud',
  fondo: { nombre: 'solicitud-transferencia.jpg', alto: 1158 },
  observacion: true,
  posiciones: (c) => [
    { top: 42, left: 595, texto: c('ppu') },
    { top: 137, left: 480, texto: c('fechaHoy') },
    { top: 212, left: 50, texto: c('tipoVehiculo') },
    { top: 212, left: 268, texto: c('marca') },
    { top: 212, left: 425, texto: c('anoFabricacion') },
    { top: 212, left: 500, texto: c('modelo') },
    { top: 244, left: 50, texto: c('color') },
    { top: 274, left: 50, texto: c('nroSerieVin') },
    { top: 242, left: 418, texto: c('nroMotor') },
    { top: 241, left: 603, texto: c('nroChasis') },
    { top: 457, left: 50, texto: c('razonSocialPropietario') },
    { top: 425, left: 440, texto: rutEnCasillas(c('rutPropietario'), RUT_PROPIETARIO) },
    { top: 542, left: 50, texto: c('razonSocialAdquirente') },
    { top: 515, left: 440, texto: rutEnCasillas(c('rutAdquirente'), RUT_ADQUIRENTE) },
    { top: 580, left: 50, texto: c('domicilioAdquirente') },
    { top: 580, left: 430, texto: c('comunaCiudadAdquirente') },
    ...solicitante(c, 30, 30, 255),
    { top: 838, left: 190, texto: c('tipoDocumento') },
    { top: 890, left: 190, texto: c('nroDocumento') },
    // Fixed amount of the ASP (registration fee), printed as is.
    { top: 890, left: 640, texto: '27.540' },
    { top: 920, left: 190, texto: c('lugarFechaDocumento') },
    { top: 953, left: 190, texto: c('emisorDocumento') },
    { top: 984, left: 190, texto: c('rutEmisorDocumento') },
    { top: 1060, left: 74, texto: c('precioVenta') },
    { top: 1060, left: 150, texto: 'X' },
  ],
};

const notarioTgr23 = (n: NotarioImpreso | null): Posicion[] =>
  n
    ? [
        { top: 380, left: 30, texto: n.apellidoPaterno },
        { top: 380, left: 300, texto: n.apellidoMaterno },
        { top: 380, left: 540, texto: n.nombres },
        { top: 420, left: 30, texto: n.calle },
        { top: 420, left: 276, texto: n.numero },
        { top: 420, left: 355, texto: n.complemento },
        { top: 420, left: 450, texto: n.telefono },
        { top: 420, left: 605, texto: n.ciudad },
        { top: 458, left: 596, texto: n.rut },
      ]
    : [];

const tgr23: Formato = {
  titulo: 'Formulario TGR23',
  estilo: 'tgr23',
  conNotario: true,
  posiciones: (c, notario) => [
    { top: 67, left: 600, texto: c('rutAdquirente') },
    { top: 114, left: 596, texto: c('fechaPago') },
    { top: 181, left: 60, texto: c('tipoVehiculo') },
    { top: 181, left: 276, texto: c('marca') },
    { top: 181, left: 525, texto: c('modelo') },
    { top: 220, left: 60, texto: c('anoFabricacion') },
    { top: 220, left: 296, texto: c('ppu') },
    { top: 220, left: 440, texto: c('nroMotor') },
    { top: 220, left: 560, texto: c('nroChasis') },
    { top: 295, left: 60, texto: c('precioVenta') },
    { top: 295, left: 405, texto: c('avaluoFiscal') },
    ...notarioTgr23(notario),
    { top: 543, left: 60, texto: c('razonSocialPropietario') },
    { top: 543, left: 596, texto: c('rutPropietario') },
    { top: 581, left: 30, texto: c('direccionPropietario') },
    { top: 581, left: 276, texto: c('numeroPropietario') },
    { top: 581, left: 355, texto: c('complementoPropietario') },
    { top: 581, left: 615, texto: c('comunaPropietario') },
    { top: 662, left: 60, texto: c('razonSocialAdquirente') },
    { top: 662, left: 596, texto: c('rutAdquirente') },
    { top: 700, left: 30, texto: c('direccionAdquirente') },
    { top: 700, left: 276, texto: c('numeroAdquirente') },
    { top: 700, left: 355, texto: c('complementoAdquirente') },
    { top: 700, left: 615, texto: c('comunaAdquirente') },
    { top: 780, left: 300, texto: c('baseImpuesto') },
    { top: 786, left: 596, texto: c('impuesto') },
    { top: 823, left: 596, texto: c('impuesto') },
  ],
};

const LETRAS_PPU = [535, 570, 625, 665, 705, 755] as const;

const solicitudAlzamiento: Formato = {
  titulo: 'Solicitud de Alzamiento',
  estilo: 'alzamiento',
  // alzamiento.jpg is 1910 x 2000, shown 794 wide as in the ASP.
  fondo: { nombre: 'alzamiento.jpg', alto: 831 },
  posiciones: (c) => [
    ...LETRAS_PPU.map((left, i) => ({ top: 35, left, texto: c('ppu').charAt(i) })),
    { top: 145, left: 20, texto: c('tipoVehiculo') },
    { top: 145, left: 360, texto: c('marca') },
    { top: 145, left: 655, texto: c('anoFabricacion') },
    { top: 185, left: 20, texto: c('modelo') },
    { top: 185, left: 360, texto: c('color') },
    { top: 220, left: 20, texto: c('nroMotor') },
    { top: 225, left: 320, texto: c('nroChasis') },
    { top: 225, left: 615, texto: c('nroVin') },
    { top: 280, left: 15, texto: c('razonSocialPropietario') },
    { top: 280, left: 640, texto: c('rutPropietario') },
    { top: 440, left: 60, texto: c('solicitanteNombre') },
    { top: 480, left: 60, texto: c('solicitanteDomicilio') },
    { top: 520, left: 60, texto: c('solicitanteRun') },
    { top: 520, left: 340, texto: c('solicitanteTelefono') },
    { top: 440, left: 570, texto: `REPERTORIO :${c('repertorio')}` },
    { top: 460, left: 570, texto: `OFICINA :${c('oficina')}` },
    { top: 480, left: 570, texto: `AÑO :${c('ano')}` },
    { top: 615, left: 670, texto: c('ppu') },
    // Fixed amount of the ASP, printed as is.
    { top: 640, left: 670, texto: '4.300.-' },
    { top: 585, left: 170, texto: c('tipoDocumento') },
    { top: 640, left: 170, texto: c('nroDocumento') },
    { top: 665, left: 170, texto: c('lugarFechaDocumento') },
    { top: 695, left: 170, texto: c('emisorDocumento') },
    { top: 770, left: 10, texto: c('comentario'), chico: true },
  ],
};

/**
 * printAlzamiento.asp (Formulario Alzamiento): same form, the seller is the active client (other column)
 * and the document block is not printed (the form always opened it with "alzamiento=1").
 */
const alzamiento: Formato = {
  titulo: 'Solicitud de Alzamiento',
  estilo: 'alzamiento',
  fondo: { nombre: 'alzamiento.jpg', alto: 831 },
  posiciones: (c) => [
    ...LETRAS_PPU.map((left, i) => ({ top: 35, left, texto: c('ppu').charAt(i) })),
    { top: 145, left: 20, texto: c('tipoVehiculo') },
    { top: 145, left: 360, texto: c('marca') },
    { top: 145, left: 655, texto: c('anoFabricacion') },
    { top: 185, left: 20, texto: c('modelo') },
    { top: 185, left: 360, texto: c('color') },
    { top: 220, left: 20, texto: c('nroMotor') },
    { top: 225, left: 320, texto: c('nroChasis') },
    { top: 225, left: 615, texto: c('nroVin') },
    { top: 280, left: 280, texto: c('razonSocialVendedor') },
    { top: 280, left: 640, texto: c('rutVendedor') },
    { top: 440, left: 60, texto: c('solicitanteNombre') },
    { top: 480, left: 60, texto: c('solicitanteDomicilio') },
    { top: 520, left: 60, texto: c('solicitanteRun') },
    { top: 520, left: 340, texto: c('solicitanteTelefono') },
    { top: 440, left: 570, texto: `REPERTORIO :${c('repertorio')}` },
    { top: 460, left: 570, texto: `OFICINA :${c('oficina')}` },
    { top: 480, left: 570, texto: `AÑO :${c('ano')}` },
    { top: 615, left: 670, texto: c('ppu') },
    // Fixed amount of the ASP, printed as is.
    { top: 640, left: 670, texto: '4.300.-' },
    { top: 770, left: 10, texto: c('comentario'), chico: true },
  ],
};

/** Forms printed over the official form; the Mera Tenencia solicitud is its own sheet. */
export type DocumentoPosicionado = Exclude<DocumentoImpreso, 'solicitudMeraTenencia'>;

export const FORMATOS: Record<DocumentoPosicionado, Formato> = {
  solicitudPrimeraInscripcion,
  solicitudTransferencia,
  tgr23,
  solicitudAlzamiento,
  alzamiento,
};
