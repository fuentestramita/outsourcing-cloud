import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { HttpError } from './http';

/**
 * Shows the validation errors of the API (400, details "body.<campo>") under each field.
 * Returns how many were placed.
 */
export function aplicarErroresApi<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  campos: readonly Path<T>[],
): number {
  if (!(error instanceof HttpError) || error.status !== 400) return 0;
  let colocados = 0;
  for (const detalle of error.details) {
    const campo = campos.find((c) => `body.${c}` === detalle.path);
    if (campo) {
      setError(campo, { type: 'server', message: detalle.message });
      colocados++;
    }
  }
  return colocados;
}
