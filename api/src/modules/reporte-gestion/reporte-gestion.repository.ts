import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';
import type { ProductoGestion } from './reporte-gestion.schemas.js';

const PROC = 'spuSelInformeGestion';

/** The six counts of a month. */
export interface Conteos {
  solicitadas: number;
  entregadas: number;
  aceptadas: number;
  ingresadas: number;
  rechazadas: number;
  reparos: number;
}

export interface MesSimple extends Conteos {
  mes: number;
}

/** Transferencia splits each count into "A Cliente" (TC) and "A Banco" (TB). */
export interface MesTransferencia {
  mes: number;
  aCliente: Conteos;
  aBanco: Conteos;
}

const conteo = z.coerce
  .number()
  .int()
  .nullable()
  .transform((v) => v ?? 0);

// First result set of spuSelInformeGestion for P, M and A. For P and A the procedure also returns a
// second set (its IF / ELSE runs the Mera Tenencia branch too); the ASP read only the first.
const simple = z.object({
  Mes: z.coerce.number().int(),
  SolicitadasPorBanco: conteo,
  Entregadas: conteo,
  Aceptadas: conteo,
  Ingresadas: conteo,
  Rechazadas: conteo,
  Reparos: conteo,
});

const transferencia = z.object({
  Mes: z.coerce.number().int(),
  SolicitadasPorBancoTC: conteo,
  SolicitadasPorBancoTB: conteo,
  EntregadasTC: conteo,
  EntregadasTB: conteo,
  AceptadasTC: conteo,
  AceptadasTB: conteo,
  IngresadasTC: conteo,
  IngresadasTB: conteo,
  RechazadasTC: conteo,
  RechazadasTB: conteo,
  ReparosTC: conteo,
  ReparosTB: conteo,
});

export interface FiltroGestion {
  clienteId: number;
  /** -1 = all (as the ASP; the procedure then finds nothing). */
  ano: number;
  /** -1 = all months. */
  mes: number;
}

export interface ReporteGestionRepository {
  simple(producto: Exclude<ProductoGestion, 'T'>, filtro: FiltroGestion): Promise<MesSimple[]>;
  transferencia(filtro: FiltroGestion): Promise<MesTransferencia[]>;
}

export function createReporteGestionRepository(db: ProcExecutor): ReporteGestionRepository {
  const ejecutar = async (producto: ProductoGestion, f: FiltroGestion) => {
    const { rows } = await execProc(db, PROC, {
      TipoProducto: { type: sql.VarChar(10), value: producto },
      ClienteID: { type: sql.SmallInt, value: f.clienteId },
      AnoProceso: { type: sql.Int, value: f.ano },
      Mes: { type: sql.Int, value: f.mes },
    });
    return rows;
  };

  return {
    async simple(producto, f) {
      const rows = await ejecutar(producto, f);
      return rows
        .map((r) => parseRow(PROC, simple, r))
        .map((r) => ({
          mes: r.Mes,
          solicitadas: r.SolicitadasPorBanco,
          entregadas: r.Entregadas,
          aceptadas: r.Aceptadas,
          ingresadas: r.Ingresadas,
          rechazadas: r.Rechazadas,
          reparos: r.Reparos,
        }));
    },

    async transferencia(f) {
      const rows = await ejecutar('T', f);
      return rows
        .map((r) => parseRow(PROC, transferencia, r))
        .map((r) => ({
          mes: r.Mes,
          aCliente: {
            solicitadas: r.SolicitadasPorBancoTC,
            entregadas: r.EntregadasTC,
            aceptadas: r.AceptadasTC,
            ingresadas: r.IngresadasTC,
            rechazadas: r.RechazadasTC,
            reparos: r.ReparosTC,
          },
          aBanco: {
            solicitadas: r.SolicitadasPorBancoTB,
            entregadas: r.EntregadasTB,
            aceptadas: r.AceptadasTB,
            ingresadas: r.IngresadasTB,
            rechazadas: r.RechazadasTB,
            reparos: r.ReparosTB,
          },
        }));
    },
  };
}
