/*
 * Development tool, not part of the API: shows how stored procedures are declared, reading only
 * the catalog (definition, parameters and first result set). It never executes a procedure nor
 * reads table data. Use it against the local database only.
 *
 *   npm run db:describe -- spLogin spValidaHorario
 *   npm run db:describe -- --like "spu_%Propuesta%"     (list matching names)
 *   npm run db:describe -- --tabla Maestro                (columns of a table, from the catalog)
 *
 * Connection: DB_INSPECT_CONECTION_STRING, or else CONECTION_STRING.
 */
import sql from 'mssql';

const NAME = /^[A-Za-z_][\w]{0,127}$/;
const LIKE = /^[\w%]{1,128}$/;

function connectionString(): string {
  const value = process.env.DB_INSPECT_CONECTION_STRING ?? process.env.CONECTION_STRING;
  if (!value) throw new Error('Defina DB_INSPECT_CONECTION_STRING o CONECTION_STRING');
  return value;
}

async function listar(pool: sql.ConnectionPool, patron: string): Promise<void> {
  const { recordset } = await pool
    .request()
    .input('patron', sql.NVarChar(128), patron)
    .query<{ name: string }>(
      'SELECT name FROM sys.procedures WHERE name LIKE @patron AND is_ms_shipped = 0 ORDER BY name',
    );
  for (const row of recordset) console.log(row.name);
}

async function columnasTabla(pool: sql.ConnectionPool, tabla: string): Promise<void> {
  const { recordset } = await pool
    .request()
    .input('tabla', sql.NVarChar(128), tabla)
    .query<{
      name: string;
      type: string;
      max_length: number;
      precision: number;
      scale: number;
      is_nullable: boolean;
    }>(
      `SELECT c.name, t.name AS type, c.max_length, c.precision, c.scale, c.is_nullable
         FROM sys.columns c JOIN sys.types t ON t.user_type_id = c.user_type_id
        WHERE c.object_id = OBJECT_ID(@tabla) ORDER BY c.column_id`,
    );
  console.log(`\n=== ${tabla} (${recordset.length} columnas) ===`);
  for (const c of recordset) {
    const largo = ['numeric', 'decimal'].includes(c.type)
      ? `${c.precision},${c.scale}`
      : c.max_length === -1
        ? 'max'
        : String(c.max_length);
    console.log(`${c.name} ${c.type}(${largo})${c.is_nullable ? ' NULL' : ''}`);
  }
}

async function describir(pool: sql.ConnectionPool, nombre: string): Promise<void> {
  const request = () => pool.request().input('nombre', sql.NVarChar(128), nombre);

  const params = await request().query<{
    name: string;
    type: string;
    max_length: number;
    precision: number;
    scale: number;
    is_output: boolean;
    has_default_value: boolean;
  }>(`SELECT p.name, t.name AS type, p.max_length, p.precision, p.scale, p.is_output,
              p.has_default_value
         FROM sys.parameters p JOIN sys.types t ON t.user_type_id = p.user_type_id
        WHERE p.object_id = OBJECT_ID(@nombre) ORDER BY p.parameter_id`);

  const definicion = await request().query<{ def: string | null }>(
    'SELECT OBJECT_DEFINITION(OBJECT_ID(@nombre)) AS def',
  );

  let columnas: string[];
  try {
    const result = await request().query<{
      name: string | null;
      system_type_name: string | null;
      is_nullable: boolean | null;
      error_message: string | null;
    }>(`SELECT name, system_type_name, is_nullable, error_message
          FROM sys.dm_exec_describe_first_result_set_for_object(OBJECT_ID(@nombre), 0)`);
    columnas = result.recordset.map((c) =>
      c.error_message
        ? `(no se pudo deducir: ${c.error_message})`
        : `${c.name ?? '(sin nombre)'} ${c.system_type_name ?? ''}${c.is_nullable ? ' NULL' : ''}`,
    );
  } catch (error) {
    columnas = [`(no se pudo deducir: ${(error as Error).message})`];
  }

  console.log(`\n=== ${nombre} ===`);
  if (definicion.recordset[0]?.def == null) {
    console.log('No existe o el usuario no tiene permiso VIEW DEFINITION.');
    return;
  }
  console.log('-- Parámetros');
  for (const p of params.recordset) {
    const largo = ['numeric', 'decimal'].includes(p.type)
      ? `${p.precision},${p.scale}`
      : p.max_length === -1
        ? 'max'
        : String(p.max_length);
    console.log(
      `${p.name} ${p.type}(${largo})${p.is_output ? ' OUTPUT' : ''}${p.has_default_value ? ' = default' : ''}`,
    );
  }
  if (params.recordset.length === 0) console.log('(ninguno)');
  console.log('-- Primer conjunto de resultados');
  console.log(columnas.length ? columnas.join('\n') : '(ninguno)');
  console.log('-- Definición');
  console.log(definicion.recordset[0].def.trim());
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const pool = await new sql.ConnectionPool(connectionString()).connect();
  try {
    if (args[0] === '--like') {
      const patron = args[1] ?? '';
      if (!LIKE.test(patron)) throw new Error('Patrón inválido');
      await listar(pool, patron);
      return;
    }
    if (args[0] === '--tabla') {
      for (const tabla of args.slice(1)) {
        if (!NAME.test(tabla)) throw new Error(`Nombre inválido: ${tabla}`);
        await columnasTabla(pool, tabla);
      }
      return;
    }
    if (args.length === 0) throw new Error('Indique uno o más nombres de procedimiento');
    for (const nombre of args) {
      if (!NAME.test(nombre)) throw new Error(`Nombre inválido: ${nombre}`);
      await describir(pool, nombre);
    }
  } finally {
    await pool.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
