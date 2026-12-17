import sql from 'mssql';
import { describe, expect, it, vi } from 'vitest';
import { execProc, type ProcExecutor } from './exec-proc.js';

function fakeExecutor(result: Partial<sql.IProcedureResult<unknown>>) {
  const request = {
    input: vi.fn().mockReturnThis(),
    output: vi.fn().mockReturnThis(),
    execute: vi
      .fn()
      .mockResolvedValue({ recordsets: [], recordset: undefined, output: {}, ...result }),
  };
  const executor = { request: () => request as unknown as sql.Request } satisfies ProcExecutor;
  return { executor, request };
}

describe('execProc', () => {
  it('binds typed inputs and outputs and runs the procedure by name', async () => {
    const rows = [{ PropuestaID: 1 }];
    const { executor, request } = fakeExecutor({
      recordset: rows as never,
      recordsets: [rows] as never,
      output: { Status: 7 },
    });

    const result = await execProc<{ PropuestaID: number }, { Status: number }>(
      executor,
      'spu_INS_Propuesta',
      {
        PropuestaID: { type: sql.Int, value: -1 },
        Descripcion: { type: sql.VarChar(128), value: "O'Higgins" },
      },
      { Status: sql.Int },
    );

    expect(request.input).toHaveBeenCalledWith('PropuestaID', sql.Int, -1);
    expect(request.input).toHaveBeenCalledWith('Descripcion', expect.anything(), "O'Higgins");
    expect(request.output).toHaveBeenCalledWith('Status', sql.Int);
    expect(request.execute).toHaveBeenCalledWith('spu_INS_Propuesta');
    expect(result.rows).toEqual(rows);
    expect(result.output.Status).toBe(7);
  });

  it('sends undefined values as NULL', async () => {
    const { executor, request } = fakeExecutor({});
    await execProc(executor, 'spX', { A: { type: sql.Int, value: undefined } });
    expect(request.input).toHaveBeenCalledWith('A', sql.Int, null);
  });

  it('returns an empty list when the procedure returns no result set', async () => {
    const { executor } = fakeExecutor({});
    const result = await execProc(executor, 'spX');
    expect(result.rows).toEqual([]);
  });

  it.each(['spX; DROP TABLE Users', 'sp X', "spX'", ''])(
    'rejects the procedure name %j',
    async (name) => {
      const { executor, request } = fakeExecutor({});
      await expect(execProc(executor, name)).rejects.toThrow(/Invalid stored procedure name/);
      expect(request.execute).not.toHaveBeenCalled();
    },
  );

  it('accepts a schema-qualified name', async () => {
    const { executor, request } = fakeExecutor({});
    await execProc(executor, 'dbo.spListaClientes');
    expect(request.execute).toHaveBeenCalledWith('dbo.spListaClientes');
  });

  it('rejects an invalid parameter name', async () => {
    const { executor } = fakeExecutor({});
    await expect(execProc(executor, 'spX', { 'a b': { type: sql.Int, value: 1 } })).rejects.toThrow(
      /parameter name/,
    );
  });
});
