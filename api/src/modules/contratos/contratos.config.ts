import type { ConfigDocumentoProducto } from '../documentos-producto/documentos-producto.routes.js';

/** Contratos y anexos (lstContratos.asp + frmContratos.asp). Same shape as Propuestas. */
export const contratosConfig: ConfigDocumentoProducto = {
  recurso: 'contrato',
  procs: {
    lista: 'spu_SEL_ContratosAnexos',
    guardar: 'spu_INS_ContratoAnexo',
    eliminar: 'spu_DEL_ContratoAnexo',
    id: 'ContratoAnexoID',
  },
  etiquetaPdf: 'CONTRATOANEXO',
  noEncontrado: 'El contrato o anexo no existe',
  permisos: { ver: 'contratos.ver', editar: 'contratos.editar', eliminar: 'contratos.eliminar' },
};
