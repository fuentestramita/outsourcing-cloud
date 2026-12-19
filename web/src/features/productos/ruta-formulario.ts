import type { Permiso } from '../auth/types';
import type { FilaProducto } from './schemas';

/** Form of each product; despachos and products without a form have none. */
const FORMULARIOS: Readonly<Record<string, { ruta: string; permiso: Permiso }>> = {
  P: { ruta: '/primera-inscripcion', permiso: 'primeraInscripcion.ver' },
  T: { ruta: '/transferencia', permiso: 'transferencia.ver' },
  B: { ruta: '/transferencia-banco', permiso: 'transferencia.ver' },
  M: { ruta: '/mera-tenencia', permiso: 'meraTenencia.ver' },
  R: { ruta: '/reingreso', permiso: 'reingreso.ver' },
  A: { ruta: '/alzamiento', permiso: 'alzamiento.ver' },
  D: { ruta: '/reingreso-mera-tenencia', permiso: 'reingresoMeraTenencia.ver' },
};

/**
 * Where PPU and Nro.Operación lead (the llama… functions of lstProductos.asp). Primera Inscripción
 * and Mera Tenencia open by their ID; the other forms search by plate, and `registro` lets them warn
 * when the plate has several records and they opened another one. Null when it cannot be opened.
 */
export function rutaFormularioProducto(
  { id, registro: { producto, ppu } }: Pick<FilaProducto, 'id' | 'registro'>,
  puede: (permiso: Permiso) => boolean,
): string | null {
  const formulario = FORMULARIOS[producto];
  if (!formulario || !puede(formulario.permiso)) return null;
  const { ruta } = formulario;
  if (producto === 'P' || producto === 'M') return `${ruta}?id=${String(id)}`;
  if (ppu) return `${ruta}?${new URLSearchParams({ ppu, registro: String(id) }).toString()}`;
  return null;
}
