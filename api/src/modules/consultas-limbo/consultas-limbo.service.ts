import { claveFecha } from '../../shared/fecha.js';
import type { ConsultaRow, ConsultasLimboRepository } from './consultas-limbo.repository.js';
import type { ListaConsultasQuery } from './consultas-limbo.schemas.js';

export interface ConsultaLimbo {
  cliente: string;
  usuario: string;
  /** dd/mm/aaaa hh:mm:ss */
  fecha: string;
  resultados: number;
}

export interface PaginaConsultas {
  items: ConsultaLimbo[];
  total: number;
  page: number;
  pageSize: number;
  /** The range used (the current month when the query had none). */
  desde: string;
  hasta: string;
}

const dd = (n: number) => String(n).padStart(2, '0');

/** First and last day of the month of `hoy`, dd/mm/aaaa (PrimerDiaDeMes / UltimoDiaDeMes). */
export function mesDe(hoy: Date): { desde: string; hasta: string } {
  const mes = `${dd(hoy.getMonth() + 1)}/${String(hoy.getFullYear())}`;
  const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  return { desde: `01/${mes}`, hasta: `${dd(ultimo)}/${mes}` };
}

/** "dd/mm/aaaa hh:mm:ss" → sortable "aaaammdd hh:mm:ss". */
const claveFechaHora = (fecha: string | null) =>
  fecha ? `${claveFecha(fecha.slice(0, 10))}${fecha.slice(10)}` : '';

export function createConsultasLimboService(
  repository: ConsultasLimboRepository,
  now = () => new Date(),
) {
  return {
    /** Few rows (13 in the whole local copy); newest first, paged here. */
    async lista(clienteId: number, query: ListaConsultasQuery): Promise<PaginaConsultas> {
      const mes = mesDe(now());
      const desde = query.desde ?? mes.desde;
      const hasta = query.hasta ?? mes.hasta;
      const filas = await repository.lista({ clienteId, desde, hasta });
      const ordenadas = [...filas].sort((a, b) =>
        claveFechaHora(b.Fecha).localeCompare(claveFechaHora(a.Fecha)),
      );
      const inicio = (query.page - 1) * query.pageSize;
      return {
        items: ordenadas.slice(inicio, inicio + query.pageSize).map(aConsulta),
        total: filas.length,
        page: query.page,
        pageSize: query.pageSize,
        desde,
        hasta,
      };
    },
  };
}

function aConsulta(fila: ConsultaRow): ConsultaLimbo {
  return {
    cliente: fila.Nombre?.trim() ?? '',
    usuario: fila.NombreUsuario?.trim() ?? '',
    fecha: fila.Fecha ?? '',
    resultados: fila.Resultados ?? 0,
  };
}

export type ConsultasLimboService = ReturnType<typeof createConsultasLimboService>;
