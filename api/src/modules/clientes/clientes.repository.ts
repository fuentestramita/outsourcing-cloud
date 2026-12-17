import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

/* spListaClientes: select ClienteID, Cliente, URLBotonEntrada, Activo from Clientes order by orden */
const clienteRow = z.object({
  ClienteID: z.coerce.number().int(),
  Cliente: z.string(),
  URLBotonEntrada: z.string().nullable(),
  Activo: z.union([z.boolean(), z.number()]).transform(Boolean),
});

export interface Cliente {
  id: number;
  nombre: string;
  /** Image path of the client button in the ASP site (column URLBotonEntrada), as stored. */
  boton: string | null;
  activo: boolean;
}

export interface ClientesRepository {
  /** spListaClientes: every client, active or not, ordered by Clientes.orden. */
  lista(): Promise<Cliente[]>;
}

export function createClientesRepository(db: ProcExecutor): ClientesRepository {
  return {
    async lista() {
      const { rows } = await execProc(db, 'spListaClientes');
      return rows.map((row) => {
        const parsed = parseRow('spListaClientes', clienteRow, row);
        return {
          id: parsed.ClienteID,
          nombre: parsed.Cliente,
          boton: parsed.URLBotonEntrada,
          activo: parsed.Activo,
        };
      });
    },
  };
}
