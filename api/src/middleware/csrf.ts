import type { RequestHandler } from 'express';
import { ForbiddenError } from '../shared/errors.js';

export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'tramita';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * With cookie sessions, a request that changes data must carry a custom header. Other sites
 * cannot send it without a CORS preflight, which only the web's origin passes.
 */
export const requireCsrfHeader: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method) || req.get(CSRF_HEADER) === CSRF_VALUE) {
    next();
    return;
  }
  next(new ForbiddenError('Solicitud rechazada'));
};
