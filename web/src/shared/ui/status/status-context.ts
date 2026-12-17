import { createContext } from 'react';

export interface StatusState {
  /** Text shown in the status bar, e.g. "Listo" or "1 error de validación". */
  message: string;
  tone: 'normal' | 'error';
}

export interface StatusContextValue extends StatusState {
  setStatus: (message: string, tone?: StatusState['tone']) => void;
}

export const StatusContext = createContext<StatusContextValue | null>(null);
