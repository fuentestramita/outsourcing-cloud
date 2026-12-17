import type { ConfigDocumentoPeriodo } from '../documentos-periodo/config';

/** Facturas emitidas (lstCargaFacturas.asp + frmCargaFacturas.asp). */
export const facturasConfig: ConfigDocumentoPeriodo = {
  recurso: 'facturas',
  conFactura: true,
  titulo: 'Facturas',
  tituloDetalle: 'Factura',
  tituloNuevo: 'Nueva factura',
  botonAgregar: 'Agregar factura',
  ayudaLista: (cliente) => `Facturas emitidas a ${cliente} por producto y período.`,
  textos: {
    sinDocumentos: 'El cliente no tiene facturas.',
    sinResultados: 'No hay facturas con los filtros indicados.',
    guardado: 'Factura guardada',
    eliminado: 'Factura eliminada',
    confirmarEliminar: '¿Eliminar la factura?',
    soloLectura: 'Consulta de la factura. Su perfil no permite modificarla.',
    noSeAbre: 'No se pudo abrir la factura.',
  },
  permisos: { ver: 'facturas.ver', editar: 'facturas.editar', eliminar: 'facturas.eliminar' },
};
