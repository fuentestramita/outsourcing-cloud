import type { ConfigDocumentoPeriodo } from '../documentos-periodo/documentos-periodo.routes.js';
import { mes2 } from '../documentos-periodo/documentos-periodo.service.js';

/** Facturas emitidas (lstCargaFacturas.asp + frmCargaFacturas.asp). */
export const facturasConfig: ConfigDocumentoPeriodo = {
  recurso: 'factura',
  procs: {
    lista: 'spu_SEL_FacturasEmitidas',
    guardar: 'spu_INS_FacturaEmitida',
    eliminar: 'spu_DEL_FacturaEmitida',
    id: 'FacturasEmitidasID',
    idEliminar: 'FacturaEmitidaID',
    conFactura: true,
  },
  // As the "?" button of frmCargaFacturas.asp: P2062013_520.
  nombrePdf: (d, clienteId) =>
    `${d.producto}${clienteId}${mes2(d.mes)}${d.ano}_${d.nroFactura ?? ''}`,
  noEncontrado: 'La factura no existe',
  permisos: { ver: 'facturas.ver', editar: 'facturas.editar', eliminar: 'facturas.eliminar' },
};
