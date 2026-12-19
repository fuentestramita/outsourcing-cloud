import type sql from 'mssql';
import type { ProcExecutor } from '../db/exec-proc.js';

/** Rows of the first result set, or rows plus OUTPUT parameters. */
export type ProcHandler = (
  inputs: Record<string, unknown>,
) => unknown[] | { rows?: unknown[]; output?: Record<string, unknown> };

export interface ProcCall {
  proc: string;
  inputs: Record<string, unknown>;
}

/** Hash of the password "x", cheap on purpose: every test logs in. */
const HASH_X =
  '$argon2id$v=19$m=8,t=1,p=1$c2FsLWRlLXBydWViYS0xNg$sgsDlglL1fZH26DjLUZqOI+6SUTjMTpsh+1z7QoWmj0';

/**
 * Stand-in for the connection pool: answers each stored procedure with a handler. Without one for
 * spLogin_v2, the users of the spLogin handler log in with the password "x".
 */
export function createFakeDb(propios: Record<string, ProcHandler>) {
  const handlers: Record<string, ProcHandler> = {
    spLogin_v2: ({ Usuario }) => {
      const usuarios = propios.spLogin?.({ Usuario, Clave: 'x' }) ?? [];
      return (Array.isArray(usuarios) ? usuarios : []).map((u) => ({
        ...(u as object),
        ClaveHash: HASH_X,
        IgnoraMayusculas: true,
        EnHorario: true,
      }));
    },
    ...propios,
  };
  const calls: ProcCall[] = [];

  const executor: ProcExecutor = {
    request() {
      const inputs: Record<string, unknown> = {};
      const request = {
        input(name: string, _type: unknown, value: unknown) {
          inputs[name] = value;
          return request;
        },
        output() {
          return request;
        },
        execute(proc: string) {
          calls.push({ proc, inputs });
          const handler = handlers[proc];
          if (!handler) return Promise.reject(new Error(`No fake for ${proc}`));
          const answer = handler(inputs);
          const rows = Array.isArray(answer) ? answer : (answer.rows ?? []);
          const output = Array.isArray(answer) ? {} : (answer.output ?? {});
          return Promise.resolve({
            recordset: rows,
            recordsets: [rows],
            output,
            returnValue: 0,
          });
        },
      };
      return request as unknown as sql.Request;
    },
  };

  return { executor, calls, handlers };
}
