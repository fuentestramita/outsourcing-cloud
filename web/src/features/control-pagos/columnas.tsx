import type { TableColumnsType } from 'antd';
import { CeldaPdf, columnaPdf } from '../../shared/ui/form';
import type { ControlPago, Vista } from './schemas';

type Columna = TableColumnsType<ControlPago>[number];

const enteros = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
const decimales = new Intl.NumberFormat('es-CL', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** As the ASP (formatNumber): integers without decimals, services and mail with two. */
export const formatoEntero = (valor: number | null) => enteros.format(valor ?? 0);
export const formatoDecimal = (valor: number | null) => decimales.format(valor ?? 0);

type CampoTexto = {
  [K in keyof ControlPago]: ControlPago[K] extends string | number | null ? K : never;
}[keyof ControlPago];

type CampoNumero = {
  [K in keyof ControlPago]: ControlPago[K] extends number | null ? K : never;
}[keyof ControlPago];

const texto = (key: CampoTexto, title: string, className?: string): Columna => ({
  key,
  title,
  dataIndex: key,
  ...(className ? { className } : {}),
});

const monto = (
  key: CampoNumero,
  title: string,
  formato: (valor: number | null) => string,
): Columna => ({
  key,
  title,
  align: 'right',
  render: (_, r) => formato(r[key]),
});

/*
 * Titles are exactly the ones of lstControlPagos.asp, per product: the client names the same data
 * differently in each product (user decision, 2026-12-15). Do not normalize them.
 */
const C = {
  origen: texto('origen', 'Origen'),
  recepcion: texto('fechaRecepcionBanco', 'Fecha Recepción Banco'),
  // Alzamiento: same data, the ASP title.
  ingresoRnvm: texto('fechaRecepcionBanco', 'Fecha Ingreso RNVM'),
  carga: texto('fechaCarga', 'Fecha Carga'),
  tipo: texto('tipoProducto', 'Tipo Producto'),
  operacion: texto('nroOperacion', 'Nro.Operación'),
  material: texto('material', 'N°Material/Bien'),
  rut: texto('rut', 'RUT Cliente'),
  estado: texto('estado', 'Estado RNVM'),
  folio: texto('folio', 'Folio'),
  // A red icon only when the file exists (the ASP linked it without checking).
  pdf: {
    key: 'pdf',
    ...columnaPdf('PDF'),
    render: (_, r) => <CeldaPdf enlace={r.enlacePdf} />,
  } satisfies Columna,
  nroDoctoReembolso: texto('nroDoctoReembolso', 'Docto.Reembolso'),
  fechaReembolso: texto('fechaDepositoReembolso', 'Fecha Deposito'),
  montoReembolso: monto('montoReembolso', 'Monto Reembolso', formatoEntero),
  nroFactura: texto('nroFacturaCobro', 'Nro.Factura Cobro'),
  periodoCobro: texto('periodoEntregaCobro', 'Periodo Entrega'),
  nroDoctoPago: texto('nroDoctoPagoCobro', 'Nro.Docto.Pago'),
  fechaCobro: texto('fechaDepositoCobro', 'Fecha Deposito Cobro'),
  montoCobro: monto('montoFacturaCobro', 'Monto Factura Cobro', formatoEntero),
  servicio: monto('valorServicio', 'Valor Servicio', formatoDecimal),
  primera: monto('valorInscripcion', 'Valor Primera', formatoEntero),
  transferencia: monto('valorTransferencia', 'Valor Transferencia', formatoEntero),
  anotacion: monto('valorAnotacion', 'Valor Anotación', formatoEntero),
  notaria: monto('valorNotaria', 'Valor Notaria', formatoEntero),
  cav: monto('valorCav', 'Valor CAV', formatoEntero),
  correo: monto('valorCorreo', 'Valor Correo', formatoDecimal),
  tgr: monto('valorTgr', 'Valor TGR', formatoEntero),
} as const;

/** Identification columns of each product, in the order of lstControlPagos.asp. */
function base(vista: Vista, ppu: Columna): Columna[] {
  switch (vista) {
    case 'T':
      return [C.origen, C.tipo, C.operacion, ppu, C.rut, C.estado, C.folio];
    case 'P':
      return [C.recepcion, C.tipo, C.operacion, C.material, ppu, C.rut, C.estado, C.folio];
    case 'A':
      return [C.ingresoRnvm, C.tipo, C.operacion, C.material, ppu, C.rut, C.estado, C.folio];
    case 'M':
      return [C.origen, C.recepcion, C.tipo, C.operacion, ppu, C.rut, C.estado, C.folio];
    case 'R':
      return [C.carga, C.tipo, C.operacion, C.material, ppu, C.rut, C.folio];
    case 'D':
      return [
        C.recepcion,
        C.tipo,
        C.operacion,
        C.material,
        C.origen,
        ppu,
        C.rut,
        C.estado,
        C.folio,
      ];
  }
}

const GASTOS: Record<Vista, Columna[]> = {
  T: [C.transferencia, C.notaria, C.cav, C.correo, C.tgr],
  P: [C.primera, C.notaria, C.cav, C.correo],
  M: [C.anotacion, C.notaria, C.cav, C.correo],
  R: [C.notaria, C.cav, C.correo],
  A: [C.notaria, C.cav, C.correo],
  D: [C.notaria, C.cav, C.correo],
};

/** Transferencia says "Periodo Entrega Reembolso"; the other products, "Periodo Entrega". */
const periodoReembolso = (vista: Vista): Columna =>
  texto('periodoEntregaReembolso', vista === 'T' ? 'Periodo Entrega Reembolso' : 'Periodo Entrega');

/** Columns of the list for the product of the filter (all products use Transferencia's). */
export function columnasDe(vista: Vista, identificador?: string): TableColumnsType<ControlPago> {
  return [
    ...base(vista, texto('ppu', 'PPU', identificador)),
    C.pdf,
    C.nroDoctoReembolso,
    periodoReembolso(vista),
    C.fechaReembolso,
    C.montoReembolso,
    C.nroFactura,
    C.periodoCobro,
    C.nroDoctoPago,
    C.fechaCobro,
    C.montoCobro,
    C.servicio,
    ...GASTOS[vista],
  ];
}
