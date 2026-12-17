import type { Request, Response } from 'express';
import { describe, expect, it } from 'vitest';
import { createSessionManager, SESSION_COOKIE, type Session } from './session.js';

const env = {
  SESSION_SECRET: 'test-secret-with-at-least-32-characters!!',
  SESSION_IDLE_MINUTES: 30,
  SESSION_MAX_HOURS: 12,
  COOKIE_SECURE: true,
};

function fakeResponse() {
  const cookies: { name: string; value: string; options: Record<string, unknown> }[] = [];
  const res = {
    cookie(name: string, value: string, options: Record<string, unknown>) {
      cookies.push({ name, value, options });
      return res;
    },
    clearCookie() {
      return res;
    },
  };
  return { res: res as unknown as Response, cookies };
}

const requestWith = (token: string) =>
  ({ cookies: { [SESSION_COOKIE]: token } }) as unknown as Request;

describe('session manager', () => {
  let clock = Date.UTC(2026, 11, 14, 9, 0, 0);
  const manager = createSessionManager(env, () => clock);
  const session: Session = {
    user: { id: 5, userName: '11.111.111-1', nombre: 'Ana', perfil: 0 },
    cliente: { id: 2, nombre: 'Banco' },
    authTime: Math.floor(clock / 1000),
  };

  it('round-trips a session through the cookie', async () => {
    const { res, cookies } = fakeResponse();
    await manager.issue(res, session);
    expect(cookies[0]?.options).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 1800_000,
    });

    const read = await manager.read(requestWith(cookies[0]?.value ?? ''));
    expect(read?.session).toEqual(session);
  });

  it('expires after the idle time', async () => {
    const { res, cookies } = fakeResponse();
    await manager.issue(res, session);
    clock += 31 * 60_000;
    expect(await manager.read(requestWith(cookies[0]?.value ?? ''))).toBeNull();
  });

  it('never lasts beyond the maximum from login, even when renewed', async () => {
    clock = Date.UTC(2026, 11, 14, 20, 50, 0); // 11 h 50 min after login
    const { res, cookies } = fakeResponse();
    await manager.issue(res, session);
    // Only 10 minutes left until the 12-hour limit.
    expect(cookies[0]?.options.maxAge).toBe(600_000);
  });

  it('rejects a token signed with another secret', async () => {
    const other = createSessionManager(
      { ...env, SESSION_SECRET: 'another-secret-with-32-characters-long!!' },
      () => clock,
    );
    const { res, cookies } = fakeResponse();
    await other.issue(res, { ...session, authTime: Math.floor(clock / 1000) });
    expect(await manager.read(requestWith(cookies[0]?.value ?? ''))).toBeNull();
  });

  it('returns null without a cookie', async () => {
    expect(await manager.read({ cookies: {} } as unknown as Request)).toBeNull();
  });
});
