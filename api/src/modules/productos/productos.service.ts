import { NotFoundError } from '../../shared/errors.js';
import type { ContextoCliente } from '../archivos/archivos.contexto.js';
import type { ArchivosService, EnlaceArchivo } from '../archivos/archivos.service.js';
import {
  EXCEL,
  EXCEL_DESPACHO,
  PANTALLA,
  PANTALLA_DESPACHO,
  texto,
  type ColumnaPantalla,
  type Contexto,
  type FilaExcel,
  type FilaPrett,
} from './productos.columnas.js';
import type {
  Asignacion,
  Etiqueta,
  FilaDespacho,
  FilaProducto,
  FiltroSp,
  ProductosRepository,
} from './productos.repository.js';
import {
  DESPACHO_CORREO,
  MANTENER,
  TODOS,
  type DatosAsignacion,
  type FiltrosProducto,
  type ListaProductosQuery,
} from './productos.schemas.js';

/** Layout of the columns: the product of the filter; "all products" uses Transferencia. */
export type Vista = keyof typeof PANTALLA | typeof DESPACHO_CORREO;

export const vistaDe = (q: FiltrosProducto): Vista => q.producto ?? 'T';

/**
 * A row of the list. `enlaces` has, by column position, the links of the PDF columns whose file
 * exists (as the ASP, which showed the icon only then); the other PDF cells have no link.
 */
export interface FilaPagina {
  id: number;
  /** What the columns with `abreFormulario` need to open the product form. */
  registro: { producto: string; ppu: string };
  celdas: string[];
  enlaces: Record<number, EnlaceArchivo>;
}

export interface PaginaProductos {
  vista: Vista;
  columnas: { titulo: string; tipo?: 'monto' | 'pdf'; abreFormulario?: true }[];
  items: FilaPagina[];
  total: number;
  page: number;
  pageSize: number;
}

/** Rows read per block when exporting. */
export const BLOQUE_EXCEL = 2000;
/**
 * Despacho Correo runs the whole original procedure on every call (5–8 s in the local copy), so its
 * export reads one large block: ~40.000 rows of 13 short columns.
 */
export const BLOQUE_DESPACHO = 50_000;

const lista = (valores: number[] | typeof TODOS) => (valores === TODOS ? '-1' : valores.join(','));

/** Filters as the procedures take them. As the ASP page, an empty "hasta" takes its "desde". */
export function filtroSp(clienteId: number, q: FiltrosProducto): FiltroSp {
  const desdeHasta = (desde: string | undefined, hasta: string | undefined) => ({
    desde: desde ?? '',
    hasta: desde === undefined ? '' : (hasta ?? desde),
  });
  const digitacion = desdeHasta(q.digitacionDesde, q.digitacionHasta);
  const ingreso = desdeHasta(q.ingresoRnvmDesde, q.ingresoRnvmHasta);
  const recepcion = desdeHasta(q.recepcionDesde, q.recepcionHasta);
  const carga = desdeHasta(q.cargaBancoDesde, q.cargaBancoHasta);
  return {
    clienteId,
    producto: q.producto ?? '',
    ppu: q.ppu ?? '',
    nroOperacion: q.nroOperacion ?? '',
    digitacionDesde: digitacion.desde,
    digitacionHasta: digitacion.hasta,
    ingresoRnvmDesde: ingreso.desde,
    ingresoRnvmHasta: ingreso.hasta,
    recepcionDesde: recepcion.desde,
    recepcionHasta: recepcion.hasta,
    cargaBancoDesde: carga.desde,
    cargaBancoHasta: carga.hasta,
    estados: lista(q.estados),
    correlativoDesde: q.correlativoDesde ?? 0,
    correlativoHasta: q.correlativoHasta ?? q.correlativoDesde ?? 0,
    origen: q.origen ?? '',
    anos: lista(q.anos),
    rut: q.rut ?? '',
    correlativoCarga: q.correlativoCarga ?? -1,
    tag: q.tag,
    solicitaDespacho: q.solicitaDespacho,
    chkRut: q.chkRut,
    chkEc: q.chkEc,
    chkF88: q.chkF88,
    nroDocumento: q.nroDocumento ?? -1,
    sla: q.sla ?? '',
    soloAlerta: q.soloAlerta,
  };
}

function asignacion(d: DatosAsignacion): Asignacion {
  return {
    ...d,
    estado: d.estado ?? -1,
    anoFiltro: d.anoFiltro === MANTENER ? -2 : d.anoFiltro === TODOS ? -1 : d.anoFiltro,
  };
}

function celdas<T>(columnas: readonly ColumnaPantalla<T>[], fila: T, ctx: Contexto): string[] {
  return columnas.map((c) => c.valor(fila, ctx));
}

const encabezados = <T>(columnas: readonly ColumnaPantalla<T>[]) =>
  columnas.map(({ titulo, tipo, abreFormulario }) => ({
    titulo,
    ...(tipo ? { tipo } : {}),
    ...(abreFormulario ? { abreFormulario } : {}),
  }));

const registro = (f: Pick<FilaProducto | FilaDespacho, 'TipoSolicitudID' | 'PPU'>) => ({
  producto: texto(f.TipoSolicitudID),
  ppu: texto(f.PPU).toUpperCase(),
});

/** Listado Maestro of the active client (lstProductos.asp and its exports). */
export function createProductosService(repository: ProductosRepository, archivos: ArchivosService) {
  /** One call to the file service per page: the PDF cells, in the active client's folder. */
  async function conEnlaces<T>(
    contextoArchivos: ContextoCliente,
    columnas: readonly ColumnaPantalla<T>[],
    filas: Omit<FilaPagina, 'enlaces'>[],
  ): Promise<FilaPagina[]> {
    const indices = columnas.flatMap((c, i) => (c.tipo === 'pdf' ? [i] : []));
    const pedidos = filas.flatMap((fila, f) =>
      indices.filter((i) => fila.celdas[i]).map((i) => ({ f, i, nombre: fila.celdas[i] ?? '' })),
    );
    const enlaces = await archivos.enlaces(
      contextoArchivos,
      pedidos.map(({ nombre }) => ({ carpeta: contextoArchivos.carpeta, candidatos: [nombre] })),
    );
    const resultado: FilaPagina[] = filas.map((fila) => ({ ...fila, enlaces: {} }));
    pedidos.forEach(({ f, i }, n) => {
      const enlace = enlaces[n];
      const fila = resultado[f];
      if (enlace && fila) fila.enlaces[i] = enlace;
    });
    return resultado;
  }

  async function contexto(clienteId: number): Promise<Contexto> {
    const cliente = await repository.datosCliente(clienteId);
    return { rutCliente: cliente?.rut ?? '' };
  }

  /** Every row of the filter, in blocks, with its position. */
  async function* bloques<T>(
    leer: (page: number, tamano: number) => Promise<{ rows: T[] }>,
    tamano = BLOQUE_EXCEL,
  ): AsyncGenerator<FilaExcel<T>> {
    let numero = 0;
    for (let page = 1; ; page++) {
      const { rows } = await leer(page, tamano);
      for (const fila of rows) yield { numero: ++numero, fila };
      if (rows.length < tamano) return;
    }
  }

  function excel(clienteId: number, q: FiltrosProducto) {
    const filtro = filtroSp(clienteId, q);
    return bloques((page, tamano) => repository.lista(filtro, page, tamano));
  }

  return {
    estados: () => repository.estados(),

    async lista(
      contextoArchivos: ContextoCliente,
      q: ListaProductosQuery,
    ): Promise<PaginaProductos> {
      const { clienteId } = contextoArchivos;
      const vista = vistaDe(q);
      const filtro = filtroSp(clienteId, q);
      const base = { vista, page: q.page, pageSize: q.pageSize };
      if (vista === DESPACHO_CORREO) {
        const { rows, total } = await repository.despacho(filtro, q.page, q.pageSize);
        const ctx = { rutCliente: '' };
        return {
          ...base,
          columnas: encabezados(PANTALLA_DESPACHO),
          items: await conEnlaces(
            contextoArchivos,
            PANTALLA_DESPACHO,
            rows.map((r) => ({
              id: r.MaestroID,
              registro: registro(r),
              celdas: celdas(PANTALLA_DESPACHO, r, ctx),
            })),
          ),
          total,
        };
      }
      const [{ rows, total }, ctx] = await Promise.all([
        repository.lista(filtro, q.page, q.pageSize),
        contexto(clienteId),
      ]);
      const columnas = PANTALLA[vista];
      return {
        ...base,
        columnas: encabezados(columnas),
        items: await conEnlaces(
          contextoArchivos,
          columnas,
          rows.map((r) => ({
            id: Number(r.MaestroID),
            registro: registro(r),
            celdas: celdas(columnas, r, ctx),
          })),
        ),
        total,
      };
    },

    columnasExcel: (vista: Vista) => (vista === DESPACHO_CORREO ? EXCEL_DESPACHO : EXCEL[vista]),

    excel,

    excelDespacho(clienteId: number, q: FiltrosProducto): AsyncGenerator<FilaExcel<FilaDespacho>> {
      const filtro = filtroSp(clienteId, q);
      return bloques((page, tamano) => repository.despacho(filtro, page, tamano), BLOQUE_DESPACHO);
    },

    async *prett(clienteId: number, q: FiltrosProducto): AsyncGenerator<FilaPrett> {
      const { rutCliente } = await contexto(clienteId);
      for await (const { fila } of excel(clienteId, q)) yield { fila, rutCliente };
    },

    /** Labels of one delivery (or all, -1) of one year, as EtiquetasExcel.asp. */
    etiquetas(clienteId: number, q: FiltrosProducto): Promise<Etiqueta[]> {
      const ano = q.anos === TODOS ? -1 : (q.anos[0] ?? -1);
      return repository.etiquetas(clienteId, q.producto ?? '', q.correlativoDesde ?? -1, ano);
    },

    async eliminar(clienteId: number, ids: readonly number[]) {
      const eliminados = await repository.eliminar(clienteId, ids);
      if (eliminados === 0)
        throw new NotFoundError('Ninguno de los registros marcados es del cliente');
      return { eliminados };
    },

    async asignar(clienteId: number, filtros: FiltrosProducto, d: DatosAsignacion) {
      const asignados = await repository.asignar(filtroSp(clienteId, filtros), asignacion(d));
      return { asignados };
    },
  };
}

export type ProductosService = ReturnType<typeof createProductosService>;
