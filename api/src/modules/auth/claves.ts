import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';

/*
 * Passwords as argon2id in the standard PHC text ("$argon2id$v=19$m=…,t=…,p=…$salt$hash"). It
 * carries its own salt and parameters and depends on no secret of the server, so the hashes can be
 * copied from one database to another.
 */

/** OWASP minimum for argon2id: 19 MiB, 2 passes, 1 lane. */
const ACTUAL = { memory: 19_456, passes: 2, parallelism: 1 };
const BYTES_SAL = 16;
const BYTES_HASH = 32;

const PHC =
  /^\$argon2id\$v=19\$m=(\d{1,7}),t=(\d{1,2}),p=(\d{1,2})\$([A-Za-z0-9+/]{11,64})\$([A-Za-z0-9+/]{22,86})$/;

interface Parametros {
  memory: number;
  passes: number;
  parallelism: number;
  message: string;
  nonce: Buffer;
  tagLength: number;
}

/** Runs in the thread pool: it does not block the other requests. */
const derivar = (parametros: Parametros) =>
  new Promise<Buffer>((resolve, reject) => {
    argon2('argon2id', parametros, (error, hash) => {
      if (error) reject(error);
      else resolve(hash);
    });
  });

const base64 = (b: Buffer) => b.toString('base64').replace(/=+$/, '');

export async function hashClave(clave: string): Promise<string> {
  const { memory: m, passes: t, parallelism: p } = ACTUAL;
  const sal = randomBytes(BYTES_SAL);
  const hash = await derivar({ ...ACTUAL, message: clave, nonce: sal, tagLength: BYTES_HASH });
  return `$argon2id$v=19$m=${String(m)},t=${String(t)},p=${String(p)}$${base64(sal)}$${base64(hash)}`;
}

export async function verificaClave(clave: string, phc: string): Promise<boolean> {
  const [, m, t, p, sal, hash] = PHC.exec(phc) ?? [];
  if (!m || !t || !p || !sal || !hash) throw new Error('Stored password hash is not valid');
  const esperado = Buffer.from(hash, 'base64');
  const calculado = await derivar({
    memory: Number(m),
    passes: Number(t),
    parallelism: Number(p),
    message: clave,
    nonce: Buffer.from(sal, 'base64'),
    tagLength: esperado.length,
  });
  return timingSafeEqual(calculado, esperado);
}

/**
 * A password inherited from Users. spLogin compares without case and ignores trailing spaces, so
 * people type it either way: its hash is the one of this form (IgnoraMayusculas = 1).
 */
export const claveHeredada = (clave: string) => clave.trimEnd().toUpperCase();

export const verificaGuardada = (
  clave: string,
  guardada: { hash: string; ignoraMayusculas: boolean },
) => verificaClave(guardada.ignoraMayusculas ? claveHeredada(clave) : clave, guardada.hash);
