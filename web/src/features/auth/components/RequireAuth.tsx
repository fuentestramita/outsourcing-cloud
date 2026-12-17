import { useQueryClient } from '@tanstack/react-query';
import { Alert, Spin } from 'antd';
import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { onUnauthorized } from '../../../shared/lib/http';
import { sesionQueryKey, useSesion } from '../hooks/use-sesion';
import { SesionContext } from '../sesion-context';

export interface LoginState {
  /** Where to return after logging in. */
  desde?: string;
  /** Why the session ended (API error code), to explain it on the login screen. */
  motivo?: string;
}

/** Shows its content only with a session; otherwise sends the user to the login screen. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { data: sesion, isPending, isError } = useSesion();
  const queryClient = useQueryClient();
  const location = useLocation();
  const [motivo, setMotivo] = useState<string>();

  useEffect(() => {
    // Any 401 from the API (expired session, outside schedule) ends the session in the app.
    onUnauthorized((error) => {
      setMotivo(error.code);
      queryClient.setQueryData(sesionQueryKey, null);
    });
    return () => {
      onUnauthorized(undefined);
    };
  }, [queryClient]);

  if (isPending) return <Spin aria-label="Cargando sesión" fullscreen />;
  if (isError) {
    return (
      <Alert
        type="error"
        showIcon
        title="No se pudo conectar con el servidor"
        description="Intente nuevamente en unos minutos."
      />
    );
  }
  if (!sesion) {
    const state: LoginState = {
      desde: `${location.pathname}${location.search}`,
      ...(motivo ? { motivo } : {}),
    };
    return <Navigate to="/login" replace state={state} />;
  }
  return <SesionContext value={sesion}>{children}</SesionContext>;
}
