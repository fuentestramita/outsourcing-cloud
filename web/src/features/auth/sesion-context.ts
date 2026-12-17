import { createContext, use } from 'react';
import type { Sesion } from './types';

export const SesionContext = createContext<Sesion | null>(null);

/** Session of a screen inside the protected area (given by <RequireAuth>), where it always exists. */
export function useSesionActiva(): Sesion {
  const sesion = use(SesionContext);
  if (!sesion) throw new Error('useSesionActiva must be used inside <RequireAuth>');
  return sesion;
}
