import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button } from 'antd';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { HttpError } from '../../../shared/lib/http';
import { formatearRut } from '../../../shared/lib/rut';
import { CampoTexto, GrupoCampos, useEnterAsTab } from '../../../shared/ui/form';
import type { LoginState } from '../components/RequireAuth';
import { useLogin, useSesion } from '../hooks/use-sesion';
import { rutaSegura } from '../safe-path';
import { CLAVE_MAXIMO, loginFormSchema, type LoginForm } from '../schemas';
import styles from './LoginPage.module.css';

const motivos: Record<string, string> = {
  OUTSIDE_SCHEDULE: 'Su sesión se cerró porque está fuera de su horario de trabajo.',
  UNAUTHORIZED: 'Su sesión terminó. Ingrese nuevamente.',
};

function mensajeError(error: Error): string {
  if (error instanceof HttpError && error.status !== 0 && error.status < 500) return error.message;
  return 'No se pudo conectar con el servidor. Intente nuevamente.';
}

export default function LoginPage() {
  const { data: sesion } = useSesion();
  const login = useLogin();
  const navigate = useNavigate();
  const state = (useLocation().state ?? {}) as LoginState;
  const destino = rutaSegura(state.desde);
  const onKeyDown = useEnterAsTab();

  const { control, handleSubmit } = useForm<LoginForm>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { usuario: '', clave: '' },
  });

  if (sesion && !login.isPending) return <Navigate to={destino} replace />;

  const onSubmit = handleSubmit((datos) => {
    login.mutate(datos, { onSuccess: () => void navigate(destino, { replace: true }) });
  });

  const aviso = state.motivo ? motivos[state.motivo] : undefined;

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <span className={styles.brand}>tramita</span>
        <span className={styles.system}>Outsourcing</span>
      </header>

      <main className={styles.main}>
        <form
          className={styles.panel}
          onSubmit={(event) => void onSubmit(event)}
          onKeyDown={onKeyDown}
          noValidate
        >
          <h1 className={styles.title}>Ingreso</h1>
          <p className={styles.help}>Los campos marcados con * son obligatorios.</p>

          {aviso && !login.isError && (
            <Alert className={styles.alert} type="warning" showIcon title={aviso} />
          )}
          {login.isError && (
            <Alert
              className={styles.alert}
              type="error"
              showIcon
              role="alert"
              title={mensajeError(login.error)}
            />
          )}

          <GrupoCampos legend="Credenciales">
            <CampoTexto
              control={control}
              name="usuario"
              label="RUT"
              required
              autoComplete="username"
              maxLength={12}
              placeholder="12.345.678-9"
              format={formatearRut}
              autoFocus
            />
            <CampoTexto
              control={control}
              name="clave"
              label="Clave"
              type="password"
              required
              autoComplete="current-password"
              maxLength={CLAVE_MAXIMO}
            />
          </GrupoCampos>

          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={login.isPending}>
              Ingresar
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
