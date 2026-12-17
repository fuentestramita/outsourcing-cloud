import type {
  ContribucionesRepository,
  ContribucionRow,
  ValoresContribucion,
} from './contribuciones.repository.js';
import {
  CAMPOS,
  type ClaveCampo,
  type FilaGuardar,
  type ListaContribucionesQuery,
} from './contribuciones.schemas.js';

export interface Contribucion {
  id: number;
  /** "R" when the row was reviewed (the ASP paints it red). */
  revisado: string;
  region: string;
  comuna: string;
  /** ComunaTeso: the commune code of the Tesorería. */
  comunaId: string;
  cuota: string;
  rol: string;
  subRol: string;
  campos: Record<ClaveCampo, string>;
}

export interface PaginaContribuciones {
  items: Contribucion[];
  total: number;
  page: number;
  pageSize: number;
}

const texto = (valor: string | number | null) => (valor === null ? '' : String(valor).trim());

const aContribucion = (r: ContribucionRow): Contribucion => ({
  id: r.ID,
  revisado: texto(r.Revisado),
  region: texto(r.Region),
  comuna: texto(r.Comuna),
  comunaId: texto(r.ComunaTeso),
  cuota: texto(r.Cuota),
  rol: texto(r.Rol),
  subRol: texto(r.SubRol),
  campos: Object.fromEntries(CAMPOS.map((c) => [c.clave, texto(r[c.columna])])) as Record<
    ClaveCampo,
    string
  >,
});

/** As spActualizaContribucion is called by the ASP: an empty code is NULL, an empty note is ''. */
const aValores = (fila: FilaGuardar): ValoresContribucion =>
  Object.fromEntries(
    CAMPOS.map((c) => {
      const valor = fila[c.clave];
      return [c.columna, valor === '' && c.clave !== 'observaciones' ? null : valor];
    }),
  ) as ValoresContribucion;

export function createContribucionesService(repository: ContribucionesRepository) {
  return {
    async lista(q: ListaContribucionesQuery): Promise<PaginaContribuciones> {
      const { rows, total } = await repository.lista(q);
      return { items: rows.map(aContribucion), total, page: q.page, pageSize: q.pageSize };
    },

    /**
     * One call per row, as the ASP. Each call stores the whole row, so saving again after a
     * failure is safe.
     */
    async guardar(filas: FilaGuardar[]): Promise<{ guardadas: number }> {
      for (const fila of filas) {
        await repository.guardar(fila.id, aValores(fila));
      }
      return { guardadas: filas.length };
    },
  };
}

export type ContribucionesService = ReturnType<typeof createContribucionesService>;
