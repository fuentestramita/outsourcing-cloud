/*
 * Operation tool, not part of the API: gives a hash (dbo.UserClave) to every user who still has only
 * the plain text password of the ASP, and copies the hashes to another server. It never prints a
 * password, a hash or a user. It does not change dbo.Users.
 *
 *   npm run claves:migrar                          (only counts)
 *   npm run claves:migrar -- --aplicar             (hashes the pending ones)
 *   npm run claves:migrar -- --exportar C:\x.sql   (script with the hashes, for another server)
 *
 * Connection: the same variables as the API. The database user must be a member of
 * rol_migra_claves while it runs (docs/modulos/cambio-clave.md).
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pino } from 'pino';
import { z } from 'zod';
import { loadEnv } from '../src/config/env.js';
import { execProc } from '../src/db/exec-proc.js';
import { createPool } from '../src/db/pool.js';
import { parseRow } from '../src/db/row.js';
import { createAuthRepository } from '../src/modules/auth/auth.repository.js';
import { claveHeredada, hashClave, verificaClave } from '../src/modules/auth/claves.js';

const pendiente = z.object({ UserID: z.coerce.number().int(), Clave: z.string().min(1) });
const conHash = z.object({
  UserID: z.coerce.number().int(),
  UserName: z.string(),
  ClaveHash: z.string(),
  IgnoraMayusculas: z.boolean(),
});

const texto = (v: string) => `'${v.replaceAll("'", "''")}'`;

/** Adds only the hashes the target lacks, and only for the same user (ID and name). */
function scriptHash(filas: z.output<typeof conHash>[]): string {
  const inserts = filas.map(
    (f) =>
      `INSERT INTO dbo.UserClave (UserID, ClaveHash, IgnoraMayusculas)
SELECT u.UserID, ${texto(f.ClaveHash)}, ${f.IgnoraMayusculas ? '1' : '0'}
FROM dbo.Users AS u
WHERE u.UserID = ${String(f.UserID)} AND u.UserName = ${texto(f.UserName)}
  AND NOT EXISTS (SELECT 1 FROM dbo.UserClave AS c WHERE c.UserID = u.UserID);
SET @n += @@ROWCOUNT;`,
  );
  return `-- Hash de claves exportados con "npm run claves:migrar -- --exportar". Requiere el script 058.
-- Contiene credenciales: no subir al repositorio ni enviar por correo; borrar después de aplicarlo.
SET NOCOUNT ON;
SET XACT_ABORT ON;
DECLARE @n int = 0;
BEGIN TRANSACTION;
${inserts.join('\n')}
COMMIT TRANSACTION;
PRINT CONCAT('Hash agregados: ', @n, ' de ${String(filas.length)}');
`;
}

function destinoExportacion(archivo: string): string {
  const destino = path.resolve(archivo);
  const repositorio = path.resolve(import.meta.dirname, '../..');
  const relativa = path.relative(repositorio, destino);
  if (!relativa.startsWith('..') && !path.isAbsolute(relativa)) {
    throw new Error('El archivo tiene credenciales: elija una carpeta fuera del repositorio');
  }
  return destino;
}

const { values } = parseArgs({
  options: { aplicar: { type: 'boolean', default: false }, exportar: { type: 'string' } },
});
const destino = values.exportar === undefined ? null : destinoExportacion(values.exportar);

const env = loadEnv();
const pool = createPool(env, pino({ level: 'warn' }));
await pool.connect();
try {
  console.log(`Servidor ${env.database.server}, base ${env.database.database}`);
  const { rows } = await execProc<unknown>(pool, 'spListaClavesSinHash_v2', {});
  const pendientes = rows.map((f) => parseRow('spListaClavesSinHash_v2', pendiente, f));
  console.log(`Usuarios sin hash: ${String(pendientes.length)}`);

  if (values.aplicar) {
    const repository = createAuthRepository(pool);
    let guardados = 0;
    for (const { UserID, Clave } of pendientes) {
      const clave = claveHeredada(Clave);
      const hash = await hashClave(clave);
      if (!(await verificaClave(clave, hash))) throw new Error('El hash no se pudo comprobar');
      if (await repository.guardarHash(UserID, { hash, ignoraMayusculas: true }, true)) guardados++;
    }
    console.log(`Hash guardados: ${String(guardados)}`);
  } else if (pendientes.length > 0) {
    console.log('No se guardó nada. Use --aplicar para crear los hash.');
  }

  if (destino) {
    const { rows: filas } = await execProc<unknown>(pool, 'spListaClavesHash_v2', {});
    const hashes = filas.map((f) => parseRow('spListaClavesHash_v2', conHash, f));
    // "wx": never overwrites a file.
    await writeFile(destino, scriptHash(hashes), { encoding: 'utf8', flag: 'wx' });
    console.log(`Exportados ${String(hashes.length)} hash a ${destino}`);
  }
} finally {
  await pool.close();
}
