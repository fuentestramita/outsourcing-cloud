import { use } from 'react';
import { StatusContext, type StatusContextValue } from './status-context';

/** Reads and updates the text of the status bar at the bottom of every screen. */
export function useStatus(): StatusContextValue {
  const context = use(StatusContext);
  if (!context) throw new Error('useStatus must be used inside <StatusProvider>');
  return context;
}
