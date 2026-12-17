import type { ConfigDocumentoPeriodo } from '../documentos-periodo/config';

/** Liquidaciones (lstLiquidaciones.asp + frmLiquidaciones.asp). */
export const liquidacionesConfig: ConfigDocumentoPeriodo = {
  recurso: 'liquidaciones',
  conFactura: false,
  titulo: 'Liquidaciones',
  tituloDetalle: 'Liquidación',
  tituloNuevo: 'Nueva liquidación',
  botonAgregar: 'Agregar liquidación',
  ayudaLista: (cliente) => `Liquidaciones de ${cliente} por producto y período.`,
  textos: {
    sinDocumentos: 'El cliente no tiene liquidaciones.',
    sinResultados: 'No hay liquidaciones con los filtros indicados.',
    guardado: 'Liquidación guardada',
    eliminado: 'Liquidación eliminada',
    confirmarEliminar: '¿Eliminar la liquidación?',
    soloLectura: 'Consulta de la liquidación. Su perfil no permite modificarla.',
    noSeAbre: 'No se pudo abrir la liquidación.',
  },
  permisos: {
    ver: 'liquidaciones.ver',
    editar: 'liquidaciones.editar',
    eliminar: 'liquidaciones.eliminar',
  },
};
