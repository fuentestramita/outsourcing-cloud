import type { ConfigDocumentoProducto } from '../documentos-producto/config';

/** Propuestas (lstPropuestas.asp + frmPropuestas.asp). Design: docs/piloto-propuestas.md. */
export const propuestasConfig: ConfigDocumentoProducto = {
  recurso: 'propuestas',
  titulo: 'Propuestas',
  tituloDetalle: 'Propuesta',
  tituloNuevo: 'Nueva propuesta',
  ayudaLista: (cliente) => `Propuestas de servicio de ${cliente}.`,
  unidad: ['propuesta', 'propuestas'],
  textos: {
    sinDocumentos: 'El cliente no tiene propuestas.',
    sinDocumentosProducto: 'No hay propuestas para el producto seleccionado.',
    guardado: 'Propuesta guardada',
    eliminado: 'Propuesta eliminada',
    confirmarEliminar: '¿Eliminar la propuesta?',
    soloLectura: 'Consulta de la propuesta. Su perfil no permite modificarla.',
    noSeAbre: 'No se pudo abrir la propuesta.',
  },
  permisos: { ver: 'propuestas.ver', editar: 'propuestas.editar', eliminar: 'propuestas.eliminar' },
};
