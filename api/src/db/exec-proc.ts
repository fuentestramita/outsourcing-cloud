import type sql from 'mssql';

/** An explicit SQL type, e.g. `sql.Int` or `sql.VarChar(50)` (taken from odbc.asp / sys.parameters). */
export type SqlType = sql.ISqlType | (() => sql.ISqlType);

export interface ProcInput {
  type: SqlType;
  value: unknown;
}

export type ProcInputs = Readonly<Record<string, ProcInput>>;
export type ProcOutputs = Readonly<Record<string, SqlType>>;

export interface ProcResult<TRow, TOutput> {
  /** First result set. */
  rows: TRow[];
  /** Every result set, for procedures that return more than one. */
  recordsets: unknown[][];
  output: TOutput;
  returnValue: unknown;
}

/** The part of mssql's ConnectionPool that execProc needs; lets tests pass a fake. */
export interface ProcExecutor {
  request(): sql.Request;
}

const PROC_NAME = /^(?:[A-Za-z_][\w]*\.)?[A-Za-z_][\w]*$/;
const PARAM_NAME = /^[A-Za-z_][\w]*$/;

/**
 * Runs a stored procedure with typed parameters. The only way the API talks to the database:
 * values always travel as parameters, never concatenated into a command.
 *
 * The caller (a repository) declares the row and output types and is responsible for mapping
 * them to domain objects.
 */
export async function execProc<
  TRow = never,
  TOutput extends Record<string, unknown> = Record<string, never>,
>(
  executor: ProcExecutor,
  procName: string,
  inputs: ProcInputs = {},
  outputs: ProcOutputs = {},
): Promise<ProcResult<TRow, TOutput>> {
  if (!PROC_NAME.test(procName)) {
    throw new Error(`Invalid stored procedure name: ${procName}`);
  }

  const request = executor.request();
  for (const [name, { type, value }] of Object.entries(inputs)) {
    assertParamName(name);
    request.input(name, type, value ?? null);
  }
  for (const [name, type] of Object.entries(outputs)) {
    assertParamName(name);
    request.output(name, type);
  }

  const result = await request.execute<TRow>(procName);
  // mssql types these as always present, but they are undefined when nothing is returned.
  return {
    rows: orEmpty<TRow>(result.recordset),
    recordsets: orEmpty(result.recordsets as unknown as unknown[][] | undefined),
    output: result.output as TOutput,
    returnValue: result.returnValue,
  };
}

function assertParamName(name: string): void {
  if (!PARAM_NAME.test(name)) {
    throw new Error(`Invalid stored procedure parameter name: ${name}`);
  }
}

function orEmpty<T>(value: T[] | undefined): T[] {
  return value ?? [];
}
