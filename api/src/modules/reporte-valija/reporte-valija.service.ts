import type { ReporteValijaRepository, ValijaRow } from './reporte-valija.repository.js';

export interface Valija {
  id: number;
  fecha: string;
  nroValija: string;
  de: string;
  ejecutivo: string;
  sucursal: string;
  nroOperacion: string;
  /** As the ASP shows it: without check digit. */
  ppu: string;
  nroPlacas: string;
  producto: string;
  correlativoEntrega: string;
}

const texto = (valor: string | number | null) => (valor === null ? '' : String(valor));

const aValija = (r: ValijaRow): Valija => ({
  id: r.MaestroID,
  fecha: texto(r.FECHA),
  nroValija: texto(r.NROVALIJA),
  de: texto(r.DE),
  ejecutivo: texto(r.EJECUTIVO),
  sucursal: texto(r.SUCURSAL),
  nroOperacion: texto(r.NROOPERACION),
  ppu: texto(r.PPU),
  nroPlacas: texto(r.NROPLACAS),
  producto: texto(r.PRODUCTO),
  correlativoEntrega: texto(r.CORRELATIVOENTREGA),
});

export function createReporteValijaService(repository: ReporteValijaRepository) {
  return {
    /**
     * Whole list, not paged: it covers one client's last 24 hours, and the print view needs every
     * row, as lstReporteValijaPrint.asp.
     */
    async lista(clienteId: number): Promise<{ items: Valija[] }> {
      const rows = await repository.lista(clienteId);
      return { items: rows.map(aValija) };
    },
  };
}

export type ReporteValijaService = ReturnType<typeof createReporteValijaService>;
