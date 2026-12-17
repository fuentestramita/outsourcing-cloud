import { nombreProducto } from '../../shared/productos.js';
import type { DireccionesRepository, DireccionRow } from './direcciones.repository.js';
import type { BusquedaDireccionesQuery } from './direcciones.schemas.js';

export interface Direccion {
  producto: string;
  productoNombre: string;
  nroOperacion: string;
  rut: string;
  razonSocial: string;
  direccion: string;
  numero: string;
  complemento: string;
  comuna: string;
  ciudad: string;
  contacto: string;
  telefonoContacto: string;
  emailContacto: string;
}

export interface PaginaDirecciones {
  items: Direccion[];
  total: number;
  page: number;
  pageSize: number;
}

const t = (value: string | null) => value?.trim() ?? '';

function aDireccion(fila: DireccionRow): Direccion {
  const producto = t(fila.TipoSolicitudID);
  return {
    producto,
    productoNombre: nombreProducto(producto),
    nroOperacion: t(fila.NROOPERACION),
    rut: t(fila.RUT),
    razonSocial: t(fila.RAZONSOCIAL),
    direccion: t(fila.DIRECCION),
    numero: t(fila.NUMERO),
    complemento: t(fila.COMPLEMENTO),
    comuna: t(fila.COMUNA),
    ciudad: t(fila.CIUDAD),
    contacto: t(fila.CONTACTO),
    telefonoContacto: t(fila.TELEFONOCONTACTO),
    emailContacto: t(fila.EMAILCONTACTO),
  };
}

export function createDireccionesService(repository: DireccionesRepository) {
  return {
    /**
     * The procedure returns every match (tens of rows for a RUT, ~0.15 s; ~2.6 s by operation
     * number in the local copy), newest first; paging is done here.
     */
    async buscar(query: BusquedaDireccionesQuery): Promise<PaginaDirecciones> {
      const filas = await repository.buscar({
        rut: query.rut ?? '',
        nroOperacion: query.nroOperacion ?? '',
      });
      const inicio = (query.page - 1) * query.pageSize;
      return {
        items: filas.slice(inicio, inicio + query.pageSize).map(aDireccion),
        total: filas.length,
        page: query.page,
        pageSize: query.pageSize,
      };
    },
  };
}

export type DireccionesService = ReturnType<typeof createDireccionesService>;
