import type {
  DigitacionRow,
  ReporteDigitacionRepository,
} from './reporte-digitacion.repository.js';
import type { ListaDigitacionQuery } from './reporte-digitacion.schemas.js';

export interface Digitacion {
  /** Position in the whole list (the "#" column of the ASP). */
  numero: number;
  usuario: string;
  formulario: string;
  /** hh:mm, as the ASP. */
  tiempo: string;
  /** "dd/mm/aaaa hh:mm:ss". */
  inicio: string;
  equipo: string;
}

export interface PaginaDigitacion {
  items: Digitacion[];
  total: number;
  page: number;
  pageSize: number;
}

const dos = (n: number | null) => String(n ?? 0).padStart(2, '0');

const aDigitacion = (r: DigitacionRow, numero: number): Digitacion => ({
  numero,
  usuario: r.Nombre ?? '',
  formulario: r.Formulario ?? '',
  tiempo: `${dos(r.Horas)}:${dos(r.Minutos)}`,
  inicio: [r.Fecha, r.Hora].filter(Boolean).join(' '),
  equipo: r.HostName ?? '',
});

export function createReporteDigitacionService(repository: ReporteDigitacionRepository) {
  return {
    async lista(q: ListaDigitacionQuery): Promise<PaginaDigitacion> {
      const { rows, total } = await repository.lista(q);
      const inicio = (q.page - 1) * q.pageSize;
      return {
        items: rows.map((r, i) => aDigitacion(r, inicio + i + 1)),
        total,
        page: q.page,
        pageSize: q.pageSize,
      };
    },
  };
}

export type ReporteDigitacionService = ReturnType<typeof createReporteDigitacionService>;
