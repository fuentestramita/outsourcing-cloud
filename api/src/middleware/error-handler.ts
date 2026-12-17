import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, NotFoundError } from '../shared/errors.js';

interface ErrorBody {
  error: { code: string; message: string; details?: AppError['details']; requestId?: string };
}

/** Errors raised by express.json() carry `type` and `status`. */
function isBodyParserError(error: unknown): error is { type: string; status: number } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    typeof error.type === 'string' &&
    error.type.startsWith('entity.')
  );
}

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new NotFoundError('Ruta no encontrada'));
};

/**
 * Central error handler. Known errors become a JSON response with a safe message; anything else
 * is logged with its stack and answered with a generic 500. SQL messages and stack traces never
 * reach the client.
 */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  // A download already under way (e.g. an Excel read in blocks): it can only be cut off.
  if (res.headersSent) {
    req.log.error({ err: error }, 'error after the response started');
    res.destroy();
    return;
  }
  const requestId = typeof req.id === 'object' ? undefined : String(req.id);
  let status: number;
  let body: ErrorBody;

  if (error instanceof AppError) {
    status = error.status;
    body = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    };
  } else if (isBodyParserError(error)) {
    status = error.type === 'entity.too.large' ? 413 : 400;
    body = {
      error: {
        code: status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_BODY',
        message:
          status === 413
            ? 'El contenido enviado es demasiado grande'
            : 'El contenido enviado no es válido',
      },
    };
  } else {
    status = 500;
    body = { error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } };
  }

  if (status >= 500) {
    req.log.error({ err: error }, 'unhandled error');
  } else {
    req.log.info({ code: body.error.code, status }, 'request rejected');
  }

  if (requestId) body.error.requestId = requestId;
  res.status(status).json(body);
};
