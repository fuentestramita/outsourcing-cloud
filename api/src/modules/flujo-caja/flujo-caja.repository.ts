import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  clientes: 'spListaClientes',
  clientesFlujo: 'spListaClientesFlujo',
  servicio: 'spValoresServicio',
  reembolso: 'spValoresReembolso',
  producto: 'spValoresProducto',
  selectUf: 'spSelectValorUF',
  insertUf: 'spInsertValorUF',
  costos: 'spListaCostosAdicionales',
  insertCosto: 'spInsertCostoMensual',
} as const;

/** Products of the report, in the order of the ASP rows (spValoresServicio columns). */
export const PRODUCTOS_FLUJO = ['P', 'M', 'T', 'A', 'R'] as const;
export type ProductoFlujo = (typeof PRODUCTOS_FLUJO)[number];

const valor = z.coerce.number().nullable();
const id = z.coerce.number().int();

const filaCliente = z.object({ ClienteID: id, Cliente: z.string().nullable() });

// spValoresServicio: sum of ValorTramita (UF) per client, month and product.
const filaServicio = z.object({
  ClienteID: id,
  Mes: z.coerce.number().int(),
  Primera: valor,
  MeraTenencia: valor,
  Transferencia: valor,
  Alzamiento: valor,
  reingreso: valor,
});

// spValoresReembolso.
const filaReembolso = z.object({
  ClienteID: id,
  Mes: z.coerce.number().int(),
  primera: valor,
  MeraTenencia: valor,
  Transferencia: valor,
  Alzamiento: valor,
  ValorNotaria: valor,
});

// spValoresProducto.
const filaProducto = z.object({
  ClienteID: id,
  Cliente: z.string().nullable(),
  Mes: z.coerce.number().int(),
  ValorTramita: valor,
  ValorNotaria: valor,
  ValorInscripcion: valor,
  ValorDespachoCorreo: valor,
  ValorCAV: valor,
  ValorTAG: valor,
  ValorConsultaPDF: valor,
  ImpuestoTGR: valor,
});

const monto = z.coerce.number();

// spListaCostosAdicionales: one column per month.
const filaCosto = z.object({
  CostoAdicionalID: id,
  Nombre: z.string().nullable(),
  Enero: monto,
  Febrero: monto,
  Marzo: monto,
  Abril: monto,
  Mayo: monto,
  Junio: monto,
  Julio: monto,
  Agosto: monto,
  Septiembre: monto,
  Octubre: monto,
  Noviembre: monto,
  Diciembre: monto,
});

const ufOutput = z.object({ Valor: z.coerce.number().nullable() });
const statusOutput = z.object({ Status: z.coerce.number().int().nullable() });

export interface ClienteFlujo {
  id: number;
  nombre: string;
}

/** Amounts per product of one client and month (spValoresServicio). */
export interface ValoresServicio {
  clienteId: number;
  mes: number;
  valores: Record<ProductoFlujo, number>;
}

/**
 * spValoresReembolso, read as the ASP rows: the fifth row ("Reingreso") shows ValorNotaria, the
 * fifth column the ASP reads.
 */
export interface ValoresReembolso {
  clienteId: number;
  mes: number;
  valores: Record<ProductoFlujo, number>;
}

export interface ValoresProducto {
  clienteId: number;
  cliente: string;
  mes: number;
  valorTramita: number;
  valorNotaria: number;
  valorInscripcion: number;
  valorDespachoCorreo: number;
  valorCAV: number;
  valorTAG: number;
  valorConsultaPDF: number;
  impuestoTGR: number;
}

export interface CostoAdicional {
  id: number;
  nombre: string;
  /** January to December. */
  montos: number[];
}

/** Parameters of the report procedures: -1 means all. */
export interface FiltroSp {
  clienteId: number;
  mes: number;
  ano: number;
}

export interface FlujoCajaRepository {
  /** spListaClientes: every client, active or not (the ASP filter). */
  clientes(): Promise<ClienteFlujo[]>;
  /** spListaClientesFlujo: active clients, the columns of the summary tables. */
  clientesFlujo(clienteId: number): Promise<ClienteFlujo[]>;
  servicio(f: FiltroSp): Promise<ValoresServicio[]>;
  reembolso(f: FiltroSp): Promise<ValoresReembolso[]>;
  producto(f: FiltroSp, producto: ProductoFlujo): Promise<ValoresProducto[]>;
  /** Stored UF of a month, or null. */
  uf(mes: number, ano: number): Promise<number | null>;
  grabarUf(mes: number, ano: number, valor: number): Promise<boolean>;
  costos(ano: number): Promise<CostoAdicional[]>;
  grabarCosto(costoId: number, mes: number, ano: number, monto: number): Promise<void>;
}

const n = (v: number | null) => v ?? 0;
const nombre = (v: string | null) => v ?? '';

function filtroInputs(f: FiltroSp) {
  return {
    ClienteID: { type: sql.SmallInt, value: f.clienteId },
    Mes: { type: sql.SmallInt, value: f.mes },
    AnoProceso: { type: sql.Int, value: f.ano },
  };
}

export function createFlujoCajaRepository(db: ProcExecutor): FlujoCajaRepository {
  async function listaClientes(proc: string, inputs = {}) {
    const { rows } = await execProc(db, proc, inputs);
    return rows.map((row) => {
      const p = parseRow(proc, filaCliente, row);
      return { id: p.ClienteID, nombre: nombre(p.Cliente) };
    });
  }

  return {
    clientes: () => listaClientes(PROC.clientes),

    clientesFlujo: (clienteId) =>
      listaClientes(PROC.clientesFlujo, {
        ClienteID: { type: sql.SmallInt, value: clienteId },
      }),

    async servicio(f) {
      const { rows } = await execProc(db, PROC.servicio, filtroInputs(f));
      return rows.map((row) => {
        const p = parseRow(PROC.servicio, filaServicio, row);
        return {
          clienteId: p.ClienteID,
          mes: p.Mes,
          valores: {
            P: n(p.Primera),
            M: n(p.MeraTenencia),
            T: n(p.Transferencia),
            A: n(p.Alzamiento),
            R: n(p.reingreso),
          },
        };
      });
    },

    async reembolso(f) {
      const { rows } = await execProc(db, PROC.reembolso, filtroInputs(f));
      return rows.map((row) => {
        const p = parseRow(PROC.reembolso, filaReembolso, row);
        return {
          clienteId: p.ClienteID,
          mes: p.Mes,
          valores: {
            P: n(p.primera),
            M: n(p.MeraTenencia),
            T: n(p.Transferencia),
            A: n(p.Alzamiento),
            R: n(p.ValorNotaria),
          },
        };
      });
    },

    async producto(f, producto) {
      const { rows } = await execProc(db, PROC.producto, {
        ...filtroInputs(f),
        tipoSolicitudID: { type: sql.VarChar(1), value: producto },
      });
      return rows.map((row) => {
        const p = parseRow(PROC.producto, filaProducto, row);
        return {
          clienteId: p.ClienteID,
          cliente: nombre(p.Cliente),
          mes: p.Mes,
          valorTramita: n(p.ValorTramita),
          valorNotaria: n(p.ValorNotaria),
          valorInscripcion: n(p.ValorInscripcion),
          valorDespachoCorreo: n(p.ValorDespachoCorreo),
          valorCAV: n(p.ValorCAV),
          valorTAG: n(p.ValorTAG),
          valorConsultaPDF: n(p.ValorConsultaPDF),
          impuestoTGR: n(p.ImpuestoTGR),
        };
      });
    },

    async uf(mes, ano) {
      const { output } = await execProc(
        db,
        PROC.selectUf,
        { Mes: { type: sql.SmallInt, value: mes }, Ano: { type: sql.Int, value: ano } },
        { Valor: sql.Decimal(10, 3) },
      );
      return parseRow(PROC.selectUf, ufOutput, output).Valor;
    },

    async grabarUf(mes, ano, valor) {
      const { output } = await execProc(
        db,
        PROC.insertUf,
        {
          Mes: { type: sql.SmallInt, value: mes },
          Ano: { type: sql.Int, value: ano },
          Valor: { type: sql.Decimal(10, 3), value: valor },
        },
        { Status: sql.SmallInt },
      );
      return parseRow(PROC.insertUf, statusOutput, output).Status === 0;
    },

    async costos(ano) {
      const { rows } = await execProc(db, PROC.costos, { Ano: { type: sql.Int, value: ano } });
      return rows.map((row) => {
        const p = parseRow(PROC.costos, filaCosto, row);
        return {
          id: p.CostoAdicionalID,
          nombre: nombre(p.Nombre),
          montos: [
            p.Enero,
            p.Febrero,
            p.Marzo,
            p.Abril,
            p.Mayo,
            p.Junio,
            p.Julio,
            p.Agosto,
            p.Septiembre,
            p.Octubre,
            p.Noviembre,
            p.Diciembre,
          ],
        };
      });
    },

    // spInsertCostoMensual inserts or updates the month; its @Status is always 0 at the end.
    async grabarCosto(costoId, mes, ano, monto) {
      await execProc(
        db,
        PROC.insertCosto,
        {
          CostoAdicionalID: { type: sql.Int, value: costoId },
          Mes: { type: sql.VarChar(2), value: String(mes).padStart(2, '0') },
          Ano: { type: sql.VarChar(4), value: String(ano) },
          Monto: { type: sql.Decimal(9, 0), value: monto },
        },
        { Status: sql.Int },
      );
    },
  };
}
