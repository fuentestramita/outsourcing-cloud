import type { ConfigDocumentoProducto } from '../documentos-producto/documentos-producto.routes.js';

/** Propuestas (lstPropuestas.asp + frmPropuestas.asp). Design: docs/piloto-propuestas.md. */
export const propuestasConfig: ConfigDocumentoProducto = {
  recurso: 'propuesta',
  procs: {
    lista: 'spu_SEL_PropuestasServicios',
    guardar: 'spu_INS_Propuesta',
    eliminar: 'spu_DEL_Propuesta',
    id: 'PropuestaID',
  },
  etiquetaPdf: 'PROPUESTAS',
  noEncontrado: 'La propuesta no existe',
  permisos: { ver: 'propuestas.ver', editar: 'propuestas.editar', eliminar: 'propuestas.eliminar' },
};
