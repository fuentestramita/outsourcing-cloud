import { Result } from 'antd';
import { Link, isRouteErrorResponse, useRouteError } from 'react-router';

/** Shown when a screen fails to load or throws while rendering. */
export function RouteErrorPage() {
  const error = useRouteError();
  const title = isRouteErrorResponse(error) ? `Error ${error.status}` : 'Ocurrió un error';
  return (
    <main>
      <Result
        status="error"
        title={<h1>{title}</h1>}
        subTitle="No se pudo mostrar esta pantalla. Intente nuevamente."
        extra={<Link to="/">Volver al inicio</Link>}
      />
    </main>
  );
}
