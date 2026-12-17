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

/** Stand-in for the connection pool: answers each stored procedure with a handler. */
export function createFakeDb(handlers: Record<string, ProcHandler>) {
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
