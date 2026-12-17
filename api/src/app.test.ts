import express from 'express';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from './app.js';
import { errorHandler } from './middleware/error-handler.js';
import { getValidated, validate } from './middleware/validate.js';
import { ForbiddenError } from './shared/errors.js';
import { testEnv } from './test/app-env.js';
import { createFakeDb } from './test/fake-db.js';

const env = testEnv;
const db = createFakeDb({}).executor;
const logger = pino({ level: 'silent' });

function buildApp(isDatabaseReady = () => true) {
  return createApp({ env, logger, db, isDatabaseReady });
}

describe('health endpoints', () => {
  it('GET /health answers ok without touching the database', async () => {
    const res = await request(buildApp(() => false)).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /ready answers 200 when the database is up', async () => {
    const res = await request(buildApp()).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ready', checks: { database: 'up' } });
  });

  it('GET /ready answers 503 when the database is down', async () => {
    const res = await request(buildApp(() => false)).get('/ready');
    expect(res.status).toBe(503);
    expect(res.body.checks).toEqual({ database: 'down' });
  });
});

describe('common behaviour', () => {
  it('answers unknown routes with a JSON 404 and a request id', async () => {
    const res = await request(buildApp()).get('/api/nada');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('keeps a valid incoming request id', async () => {
    const res = await request(buildApp()).get('/health').set('X-Request-Id', 'abc12345-test');
    expect(res.headers['x-request-id']).toBe('abc12345-test');
  });

  it('sets security headers and hides the framework', async () => {
    const res = await request(buildApp()).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('allows CORS with credentials only for whitelisted origins', async () => {
    const allowed = await request(buildApp()).get('/health').set('Origin', 'http://app.test');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://app.test');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const denied = await request(buildApp()).get('/health').set('Origin', 'http://evil.test');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(buildApp())
      .post('/api/nada')
      .set('Content-Type', 'application/json')
      .send('{"a":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_BODY');
  });

  it('marks API responses as not cacheable', async () => {
    const res = await request(buildApp()).get('/api/nada');
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('error handler and validation', () => {
  const schemas = {
    params: z.object({ id: z.coerce.number().int().positive() }),
    body: z.object({ descripcion: z.string().min(1).max(128) }),
  };

  const app = express();
  app.use(pinoHttp({ logger }), express.json());
  app.put('/items/:id', validate(schemas), (_req, res) => {
    const { params, body } = getValidated(res, schemas);
    res.json({ id: params.id, descripcion: body.descripcion });
  });
  app.get('/forbidden', () => {
    throw new ForbiddenError();
  });
  app.get('/boom', () => {
    throw new Error('Invalid column name Password in table Users');
  });
  app.use(errorHandler);

  it('rejects invalid input with 400 and every issue', async () => {
    const res = await request(app).put('/items/abc').send({ descripcion: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toEqual([
      'params.id',
      'body.descripcion',
    ]);
  });

  it('passes parsed and coerced values to the controller', async () => {
    const res = await request(app).put('/items/12').send({ descripcion: 'Leasing' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: 12, descripcion: 'Leasing' });
  });

  it('maps domain errors to their status', async () => {
    const res = await request(app).get('/forbidden');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('hides unexpected error messages behind a generic 500', async () => {
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Error interno del servidor');
    expect(JSON.stringify(res.body)).not.toContain('Password');
  });
});
