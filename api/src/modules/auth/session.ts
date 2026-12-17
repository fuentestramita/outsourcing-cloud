import type { Request, Response } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import type { Env } from '../../config/env.js';

export const SESSION_COOKIE = 'tramita_sesion';
const ISSUER = 'tramita-outsourcing-api';
const AUDIENCE = 'tramita-outsourcing-web';
/** A token older than this is re-issued on the next request (sliding expiration). */
const RENEW_AFTER_SECONDS = 60;

export interface SessionUser {
  id: number;
  userName: string;
  nombre: string;
  perfil: number;
}

export interface SessionCliente {
  id: number;
  nombre: string;
}

export interface Session {
  user: SessionUser;
  cliente: SessionCliente | null;
  /** When the user logged in (epoch seconds); limits the total length of the session. */
  authTime: number;
}

const claimsSchema = z.object({
  sub: z.string().regex(/^\d+$/),
  usr: z.string(),
  nom: z.string(),
  per: z.number().int(),
  cli: z.object({ id: z.number().int(), nombre: z.string() }).nullable(),
  auth_time: z.number().int(),
  iat: z.number().int(),
});

type SessionEnv = Pick<
  Env,
  | 'SESSION_SECRET'
  | 'SESSION_IDLE_MINUTES'
  | 'SESSION_MAX_HOURS'
  | 'COOKIE_DOMAIN'
  | 'COOKIE_SECURE'
>;

export interface SessionManager {
  /** Signs the session and sets it as an httpOnly cookie. */
  issue(res: Response, session: Session): Promise<void>;
  /** Reads and verifies the session cookie. Null when missing, invalid or expired. */
  read(req: Request): Promise<{ session: Session; issuedAt: number } | null>;
  /** Re-issues the cookie if it is old enough, extending the idle timeout. */
  renewIfNeeded(res: Response, session: Session, issuedAt: number): Promise<void>;
  clear(res: Response): void;
}

export function createSessionManager(env: SessionEnv, now = () => Date.now()): SessionManager {
  const key = new TextEncoder().encode(env.SESSION_SECRET);
  const idleSeconds = env.SESSION_IDLE_MINUTES * 60;
  const maxSeconds = env.SESSION_MAX_HOURS * 3600;
  const cookieOptions = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax' as const,
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
  const nowSeconds = () => Math.floor(now() / 1000);

  async function issue(res: Response, session: Session): Promise<void> {
    const issuedAt = nowSeconds();
    // Never beyond the absolute limit counted from the login.
    const expiresAt = Math.min(issuedAt + idleSeconds, session.authTime + maxSeconds);
    const token = await new SignJWT({
      usr: session.user.userName,
      nom: session.user.nombre,
      per: session.user.perfil,
      cli: session.cliente,
      auth_time: session.authTime,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(String(session.user.id))
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAt)
      .sign(key);
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: (expiresAt - issuedAt) * 1000 });
  }

  async function read(req: Request): Promise<{ session: Session; issuedAt: number } | null> {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const token = cookies?.[SESSION_COOKIE];
    if (typeof token !== 'string' || token === '') return null;
    try {
      const { payload } = await jwtVerify(token, key, {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ['HS256'],
        currentDate: new Date(now()),
      });
      const claims = claimsSchema.parse(payload);
      if (nowSeconds() - claims.auth_time > maxSeconds) return null;
      return {
        issuedAt: claims.iat,
        session: {
          user: {
            id: Number(claims.sub),
            userName: claims.usr,
            nombre: claims.nom,
            perfil: claims.per,
          },
          cliente: claims.cli,
          authTime: claims.auth_time,
        },
      };
    } catch {
      return null;
    }
  }

  async function renewIfNeeded(res: Response, session: Session, issuedAt: number): Promise<void> {
    if (nowSeconds() - issuedAt >= RENEW_AFTER_SECONDS) await issue(res, session);
  }

  function clear(res: Response): void {
    res.clearCookie(SESSION_COOKIE, cookieOptions);
  }

  return { issue, read, renewIfNeeded, clear };
}
