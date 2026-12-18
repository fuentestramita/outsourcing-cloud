import { z } from 'zod';

/** Same names the API uses (api/src/modules/permissions). The API is what really enforces them. */
export type Permiso =
  | 'clientes.seleccionar'
  | 'propuestas.ver'
  | 'propuestas.editar'
  | 'propuestas.eliminar'
  | 'contratos.ver'
  | 'contratos.editar'
  | 'contratos.eliminar'
  | 'controlEntregas.ver'
  | 'pdfEntrega.ver'
  | 'liquidaciones.ver'
  | 'liquidaciones.editar'
  | 'liquidaciones.eliminar'
  | 'facturas.ver'
  | 'facturas.editar'
  | 'facturas.eliminar'
  | 'historicoCarga.ver'
  | 'direcciones.ver'
  | 'consultasLimbo.ver'
  | 'avaluoFiscal.ver'
  | 'documentos.ver'
  | 'documentos.editar'
  | 'documentos.eliminar'
  | 'controlPagos.ver'
  | 'controlPagos.editar'
  | 'flujoCaja.ver'
  | 'flujoCaja.resultados'
  | 'flujoCaja.editar'
  | 'productos.ver'
  | 'productos.editar'
  | 'productos.eliminar'
  | 'reporteEntregas.ver'
  | 'reporteGestion.ver'
  | 'reporteDigitacion.ver'
  | 'reporteValija.ver'
  | 'horarios.ver'
  | 'horarios.editar'
  | 'contribuciones.ver'
  | 'contribuciones.editar'
  | 'despachoCorreo.imprimir'
  | 'despachoCorreo.reimprimir'
  | 'chileExpress.generar'
  | 'archivoRegistro.generar'
  | 'generaDvd.generar'
  | 'cargaBanco.cargar'
  | 'reingreso.ver'
  | 'reingreso.editar'
  | 'reingreso.eliminar'
  | 'alzamiento.ver'
  | 'alzamiento.editar'
  | 'alzamiento.eliminar'
  | 'reingresoMeraTenencia.ver'
  | 'reingresoMeraTenencia.editar'
  | 'reingresoMeraTenencia.eliminar'
  | 'meraTenencia.ver'
  | 'meraTenencia.editar'
  | 'meraTenencia.eliminar'
  | 'primeraInscripcion.ver'
  | 'primeraInscripcion.editar'
  | 'primeraInscripcion.eliminar'
  | 'transferencia.ver'
  | 'transferencia.editar'
  | 'transferencia.eliminar'
  | 'entregas.ver'
  | 'entregas.entregar';

export const sesionSchema = z.object({
  usuario: z.object({
    id: z.number(),
    userName: z.string(),
    nombre: z.string(),
    perfil: z.number(),
  }),
  cliente: z.object({ id: z.number(), nombre: z.string() }).nullable(),
  // Kept as plain strings so a permission added in the API does not break older builds.
  permisos: z.array(z.string()),
});

export type Sesion = z.infer<typeof sesionSchema>;

export function tienePermiso(sesion: Sesion, permiso: Permiso): boolean {
  return sesion.permisos.includes(permiso);
}
