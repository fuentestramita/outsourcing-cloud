/**
 * The only place that translates a user's Perfil into named permissions. Endpoints check
 * permissions, never Perfil values. Based on what home.asp shows to each profile
 * (docs/permisos.md); a module adds its permissions here when it is migrated.
 */
export const PERMISSIONS = [
  'clientes.seleccionar',
  'propuestas.ver',
  'propuestas.editar',
  'propuestas.eliminar',
  'contratos.ver',
  'contratos.editar',
  'contratos.eliminar',
  'controlEntregas.ver',
  // PDF Entrega: home.asp shows it to every profile (0, 1 and 3 in one menu, 4 in the other).
  'pdfEntrega.ver',
  'liquidaciones.ver',
  'liquidaciones.editar',
  'liquidaciones.eliminar',
  'facturas.ver',
  'facturas.editar',
  'facturas.eliminar',
  'historicoCarga.ver',
  'direcciones.ver',
  'consultasLimbo.ver',
  'avaluoFiscal.ver',
  'documentos.ver',
  'documentos.editar',
  'documentos.eliminar',
  'controlPagos.ver',
  'controlPagos.editar',
  'flujoCaja.ver',
  'flujoCaja.resultados',
  'flujoCaja.editar',
  'productos.ver',
  'productos.editar',
  'productos.eliminar',
  'reporteEntregas.ver',
  'reporteGestion.ver',
  'reporteDigitacion.ver',
  // Reporte Valija: home.asp shows it to profiles 0 and 3 (both get it from ALL).
  'reporteValija.ver',
  // Horarios de Acceso: home.asp shows it to profile 0 only.
  'horarios.ver',
  'horarios.editar',
  // Contribuciones: home.asp shows it to profiles 0, 1 and 3 (0 and 3 get it from ALL).
  'contribuciones.ver',
  'contribuciones.editar',
  // Despacho Correo (masivo y re-impresión): home.asp shows both to profiles 0, 1 and 3.
  'despachoCorreo.imprimir',
  'despachoCorreo.reimprimir',
  // Genera Excel ChileExpress: home.asp shows it to profiles 0, 1 and 3.
  'chileExpress.generar',
  'archivoRegistro.generar',
  // Genera DVD: home.asp shows it to profiles 0, 1 and 3, with the other PROCESOS.
  'generaDvd.generar',
  'cargaBanco.cargar',
  // Product forms (Reingreso, Alzamiento, Reingreso Mera Tenencia, Mera Tenencia): home.asp shows them to every profile but 4.
  'reingreso.ver',
  'reingreso.editar',
  'reingreso.eliminar',
  'alzamiento.ver',
  'alzamiento.editar',
  'alzamiento.eliminar',
  'reingresoMeraTenencia.ver',
  'reingresoMeraTenencia.editar',
  'reingresoMeraTenencia.eliminar',
  'meraTenencia.ver',
  'meraTenencia.editar',
  'meraTenencia.eliminar',
  'primeraInscripcion.ver',
  'primeraInscripcion.editar',
  'primeraInscripcion.eliminar',
  'transferencia.ver',
  'transferencia.editar',
  'transferencia.eliminar',
  'entregas.ver',
  'entregas.entregar',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL: readonly Permission[] = PERMISSIONS;

/** Permissions profile 3 does not get although it sees almost everything. */
const SOLO_PERFIL_0: readonly Permission[] = [
  'flujoCaja.resultados',
  'reporteGestion.ver',
  'reporteDigitacion.ver',
  'horarios.ver',
  'horarios.editar',
];

const byPerfil: Readonly<Record<number, readonly Permission[]>> = {
  0: ALL,
  1: [
    'clientes.seleccionar',
    'historicoCarga.ver',
    'direcciones.ver',
    'consultasLimbo.ver',
    'avaluoFiscal.ver',
    'documentos.ver',
    'documentos.editar',
    'documentos.eliminar',
    'controlPagos.ver',
    'controlPagos.editar',
    'pdfEntrega.ver',
    // Listado Maestro: as home.asp (profiles 0, 1 and 3; profile 4 has no access).
    'productos.ver',
    'productos.editar',
    'productos.eliminar',
    // Reporte Entregas: both menus of home.asp (profiles 0, 1, 3 and 4).
    'reporteEntregas.ver',
    'contribuciones.ver',
    'contribuciones.editar',
    'despachoCorreo.imprimir',
    'despachoCorreo.reimprimir',
    'chileExpress.generar',
    'archivoRegistro.generar',
    'generaDvd.generar',
    'cargaBanco.cargar',
    'reingreso.ver',
    'reingreso.editar',
    'reingreso.eliminar',
    'alzamiento.ver',
    'alzamiento.editar',
    'alzamiento.eliminar',
    'reingresoMeraTenencia.ver',
    'reingresoMeraTenencia.editar',
    'reingresoMeraTenencia.eliminar',
    'meraTenencia.ver',
    'meraTenencia.editar',
    'meraTenencia.eliminar',
    'primeraInscripcion.ver',
    'primeraInscripcion.editar',
    'primeraInscripcion.eliminar',
    'transferencia.ver',
    'transferencia.editar',
    'transferencia.eliminar',
    // ENTREGAS: home.asp shows them to profiles 0, 1 and 3.
    'entregas.ver',
    'entregas.entregar',
  ],
  // As home.asp and lstFlujoCaja.asp: only profile 0 sees the Flujo de caja results.
  // Reportes de Gestión y de Digitación and Horarios de Acceso: home.asp shows them to profile 0 only.
  3: ALL.filter((p) => !SOLO_PERFIL_0.includes(p)),
  4: [
    'clientes.seleccionar',
    'propuestas.ver',
    'contratos.ver',
    'controlEntregas.ver',
    'pdfEntrega.ver',
    'liquidaciones.ver',
    'facturas.ver',
    'historicoCarga.ver',
    // Read-only, as in the other modules (user decision, 2026-12-15).
    'controlPagos.ver',
    'flujoCaja.ver',
    'reporteEntregas.ver',
  ],
};

/** Permissions of a Perfil. An unknown Perfil gets none. */
export function permissionsFor(perfil: number): readonly Permission[] {
  return byPerfil[perfil] ?? [];
}

export function isKnownPerfil(perfil: number): boolean {
  return perfil in byPerfil;
}

export function hasPermission(perfil: number, permission: Permission): boolean {
  return permissionsFor(perfil).includes(permission);
}
