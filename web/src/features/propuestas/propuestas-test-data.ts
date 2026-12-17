import { sesionDePrueba } from '../../test/fake-api';

export const sesionConCliente = {
  ...sesionDePrueba,
  cliente: { id: 2, nombre: 'Banco Zeta' },
  permisos: ['clientes.seleccionar', 'propuestas.ver', 'propuestas.editar', 'propuestas.eliminar'],
};

export const sesionSoloLectura = {
  ...sesionConCliente,
  permisos: ['clientes.seleccionar', 'propuestas.ver'],
};

export const propuestas = [
  {
    id: 2,
    producto: 'P',
    productoNombre: 'Primera Inscripción',
    descripcion: 'Presentación',
    pdf: 'P2_PROPUESTAS_Presentación',
  },
  {
    id: 3,
    producto: 'T',
    productoNombre: 'Transferencia',
    descripcion: 'Delivery',
    pdf: 'T2_PROPUESTAS_Delivery',
  },
];
