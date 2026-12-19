import type { Permiso } from '../../features/auth/types';

/** A menu option. Without `path` it is not migrated yet: it is shown disabled, as "pendiente". */
export interface MenuItem {
  label: string;
  path?: string;
  /** Permission needed to see the option. Hiding it is only a convenience: the API decides. */
  permiso?: Permiso;
}

export interface MenuGrupo {
  label: string;
  items: MenuItem[];
}

/** Direct link, shown before the groups. */
export const inicio = { path: '/', label: 'Inicio' } as const;

/** Main menu groups and their options, in display order (agreed with the user, 2026-12-15). */
export const mainMenu: MenuGrupo[] = [
  {
    label: 'CONSULTAS',
    items: [
      { label: 'Maestro', path: '/productos', permiso: 'productos.ver' },
      { label: 'Buscar Dirección Despacho', path: '/direcciones', permiso: 'direcciones.ver' },
      { label: 'Control Entregas', path: '/control-entregas', permiso: 'controlEntregas.ver' },
      { label: 'Facturas Emitidas', path: '/facturas', permiso: 'facturas.ver' },
      { label: 'Propuestas de Servicios', path: '/propuestas', permiso: 'propuestas.ver' },
      { label: 'Contratos y Anexos', path: '/contratos', permiso: 'contratos.ver' },
      { label: 'Liquidaciones', path: '/liquidaciones', permiso: 'liquidaciones.ver' },
      // Not in the agreed list; kept here until the user places it.
      { label: 'Control de Pagos', path: '/control-pagos', permiso: 'controlPagos.ver' },
    ],
  },
  {
    label: 'INTERFACES',
    items: [
      {
        label: 'Primera Inscripción',
        path: '/primera-inscripcion',
        permiso: 'primeraInscripcion.ver',
      },
      { label: 'Transferencia', path: '/transferencia', permiso: 'transferencia.ver' },
      {
        label: 'Transferencia a Banco',
        path: '/transferencia-banco',
        permiso: 'transferencia.ver',
      },
      { label: 'Mera Tenencia', path: '/mera-tenencia', permiso: 'meraTenencia.ver' },
      { label: 'Reingreso', path: '/reingreso', permiso: 'reingreso.ver' },
      { label: 'Alzamiento', path: '/alzamiento', permiso: 'alzamiento.ver' },
      { label: 'Documentos', path: '/documentos', permiso: 'documentos.ver' },
      {
        label: 'Reingreso Mera Tenencia',
        path: '/reingreso-mera-tenencia',
        permiso: 'reingresoMeraTenencia.ver',
      },
      { label: 'Flujo de Caja', path: '/flujo-caja', permiso: 'flujoCaja.ver' },
      { label: 'Horarios de Acceso', path: '/horarios', permiso: 'horarios.ver' },
    ],
  },
  {
    label: 'ENTREGAS',
    items: [
      {
        label: 'Entrega Primera Inscripción',
        path: '/entregas/primera-inscripcion',
        permiso: 'entregas.ver',
      },
      {
        label: 'Entrega Transferencia Cliente',
        path: '/entregas/transferencia',
        permiso: 'entregas.ver',
      },
      {
        label: 'Entrega Transferencia Banco',
        path: '/entregas/transferencia-banco',
        permiso: 'entregas.ver',
      },
      { label: 'Entrega Reingreso', path: '/entregas/reingreso', permiso: 'entregas.ver' },
    ],
  },
  {
    label: 'REPORTES',
    items: [
      {
        label: 'Imprimir Despacho Correo Masivo',
        path: '/despacho-correo',
        permiso: 'despachoCorreo.imprimir',
      },
      {
        label: 're-Imprimir Despacho Correo',
        path: '/despacho-correo/reimprimir',
        permiso: 'despachoCorreo.reimprimir',
      },
      { label: 'Historico de Carga', path: '/historico-carga', permiso: 'historicoCarga.ver' },
      { label: 'Reporte Entregas', path: '/reporte-entregas', permiso: 'reporteEntregas.ver' },
      { label: 'PDF Entrega', path: '/pdf-entrega', permiso: 'pdfEntrega.ver' },
      { label: 'Excel Avaluo Fiscal', path: '/avaluo-fiscal', permiso: 'avaluoFiscal.ver' },
      { label: 'Reporte Valija', path: '/reporte-valija', permiso: 'reporteValija.ver' },
      {
        label: 'Reporte Digitación',
        path: '/reporte-digitacion',
        permiso: 'reporteDigitacion.ver',
      },
      { label: 'Reporte de Gestión', path: '/reporte-gestion', permiso: 'reporteGestion.ver' },
      {
        label: 'Reporte Consultas Limbo',
        path: '/consultas-limbo',
        permiso: 'consultasLimbo.ver',
      },
      { label: 'Contribuciones', path: '/contribuciones', permiso: 'contribuciones.ver' },
    ],
  },
  {
    label: 'PROCESOS',
    items: [
      { label: 'Carga de banco', path: '/carga-banco', permiso: 'cargaBanco.cargar' },
      {
        label: 'Genera Archivo TXT',
        path: '/archivo-registro',
        permiso: 'archivoRegistro.generar',
      },
      {
        label: 'Genera Excel ChileExpress',
        path: '/chile-express',
        permiso: 'chileExpress.generar',
      },
      { label: 'Genera DVD', path: '/genera-dvd', permiso: 'generaDvd.generar' },
    ],
  },
];

export const esPendiente = (item: MenuItem) => item.path === undefined;

/**
 * Groups with the options the user may see. Pending options are shown to everybody (disabled):
 * their permission is decided when they are migrated. Empty groups are left out.
 */
export function menuVisible(grupos: MenuGrupo[], permisos: readonly string[]): MenuGrupo[] {
  return grupos
    .map((grupo) => ({
      ...grupo,
      items: grupo.items.filter((item) => !item.permiso || permisos.includes(item.permiso)),
    }))
    .filter((grupo) => grupo.items.length > 0);
}

/** Option of the current page: the longest path that starts the location. */
export function opcionActual(grupos: MenuGrupo[], pathname: string): string | undefined {
  if (pathname === '/') return inicio.path;
  return grupos
    .flatMap((grupo) => grupo.items)
    .map((item) => item.path)
    .filter((path): path is string => path !== undefined)
    .filter((path) => pathname === path || pathname.startsWith(`${path}/`))
    .sort((a, b) => b.length - a.length)[0];
}
