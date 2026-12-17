import type { ConfigDocumentoPeriodo } from '../documentos-periodo/documentos-periodo.routes.js';
import { mes2 } from '../documentos-periodo/documentos-periodo.service.js';

/** Liquidaciones (lstLiquidaciones.asp + frmLiquidaciones.asp). */
export const liquidacionesConfig: ConfigDocumentoPeriodo = {
  recurso: 'liquidacion',
  procs: {
    lista: 'spu_SEL_Liquidaciones',
    guardar: 'spu_INS_Liquidacion',
    eliminar: 'spu_DEL_Liquidacion',
    id: 'LiquidacionID',
    idEliminar: 'LiquidacionID',
    conFactura: false,
  },
  // As the "?" button of frmLiquidaciones.asp: P2_Liquidacion_062013.
  nombrePdf: (d, clienteId) => `${d.producto}${clienteId}_Liquidacion_${mes2(d.mes)}${d.ano}`,
  noEncontrado: 'La liquidación no existe',
  permisos: {
    ver: 'liquidaciones.ver',
    editar: 'liquidaciones.editar',
    eliminar: 'liquidaciones.eliminar',
  },
};
