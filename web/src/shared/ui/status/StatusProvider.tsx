import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { StatusContext, type StatusState } from './status-context';

const ready: StatusState = { message: 'Listo', tone: 'normal' };

export function StatusProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StatusState>(ready);
  const setStatus = useCallback((message: string, tone: StatusState['tone'] = 'normal') => {
    setState({ message, tone });
  }, []);
  const value = useMemo(() => ({ ...state, setStatus }), [state, setStatus]);
  return <StatusContext value={value}>{children}</StatusContext>;
}
