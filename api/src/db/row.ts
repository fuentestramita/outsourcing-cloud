import type { z } from 'zod';

/**
 * Validates a row returned by a stored procedure. A mismatch means the procedure changed or its
 * column names are not the expected ones: it fails loudly (500, logged) instead of guessing.
 */
export function parseRow<T>(procName: string, schema: z.ZodType<T>, row: unknown): T {
  const result = schema.safeParse(row);
  if (!result.success) {
    const columns = row && typeof row === 'object' ? Object.keys(row).join(', ') : typeof row;
    throw new Error(
      `${procName} returned an unexpected row (columns: ${columns}): ${result.error.message}`,
    );
  }
  return result.data;
}
