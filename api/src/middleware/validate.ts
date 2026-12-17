import type { RequestHandler, Response } from 'express';
import type { z } from 'zod';
import { ValidationError, type ErrorDetail } from '../shared/errors.js';

export interface RequestSchemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

export type ValidatedInput<S extends RequestSchemas> = {
  [K in keyof S]: S[K] extends z.ZodType ? z.output<S[K]> : never;
};

const parts = ['params', 'query', 'body'] as const;

/**
 * Validates body, query and params with zod before the controller runs. Rejects with 400 and
 * every issue found. The parsed (and coerced) values are read with `getValidated`.
 */
export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, res, next) => {
    const details: ErrorDetail[] = [];
    const validated: Record<string, unknown> = {};

    for (const part of parts) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (result.success) {
        validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({
            path: [part, ...issue.path.map(String)].join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (details.length > 0) {
      next(new ValidationError(details));
      return;
    }
    res.locals.validated = validated;
    next();
  };
}

/** Returns the values parsed by `validate(schemas)`, typed from the same schemas. */
export function getValidated<S extends RequestSchemas>(
  res: Response,
  _schemas: S,
): ValidatedInput<S> {
  return res.locals.validated as ValidatedInput<S>;
}
