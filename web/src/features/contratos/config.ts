import type { ConfigDocumentoProducto } from '../documentos-producto/config';

/** Contratos y anexos (lstContratos.asp + frmContratos.asp). Same shape as Propuestas. */
export const contratosConfig: ConfigDocumentoProducto = {
  recurso: 'contratos',
  titulo: 'Contratos y anexos',
  tituloDetalle: 'Contrato o anexo',
  tituloNuevo: 'Nuevo contrato o anexo',
  ayudaLista: (cliente) => `Contratos y anexos de ${cliente}.`,
  unidad: ['contrato o anexo', 'contratos y anexos'],
  textos: {
    sinDocumentos: 'El cliente no tiene contratos ni anexos.',
    sinDocumentosProducto: 'No hay contratos ni anexos para el producto seleccionado.',
    guardado: 'Contrato guardado',
    eliminado: 'Contrato eliminado',
    confirmarEliminar: '¿Eliminar el contrato o anexo?',
    soloLectura: 'Consulta del contrato o anexo. Su perfil no permite modificarlo.',
    noSeAbre: 'No se pudo abrir el contrato o anexo.',
  },
  permisos: { ver: 'contratos.ver', editar: 'contratos.editar', eliminar: 'contratos.eliminar' },
};
