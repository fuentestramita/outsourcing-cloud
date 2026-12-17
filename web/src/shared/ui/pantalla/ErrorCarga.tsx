import { Alert, Button } from 'antd';
import { Link } from 'react-router';
import { HttpError } from '../../lib/http';

interface ErrorCargaProps {
  error: Error;
  onReintentar?: () => void;
}

/** Explains why a screen could not load its data, with the way out that fits the case. */
export function ErrorCarga({ error, onReintentar }: ErrorCargaProps) {
  if (error instanceof HttpError && error.code === 'CLIENTE_REQUERIDO') {
    return (
      <Alert
        type="warning"
        showIcon
        title="Debe seleccionar un cliente"
        description={
          <>
            Elija el cliente en <Link to="/">Inicio</Link> y vuelva a esta pantalla.
          </>
        }
      />
    );
  }
  const conocido = error instanceof HttpError && error.status >= 400 && error.status < 500;
  return (
    <Alert
      type="error"
      showIcon
      title={conocido ? error.message : 'No se pudieron cargar los datos'}
      action={
        onReintentar && !conocido ? (
          <Button size="small" onClick={onReintentar}>
            Reintentar
          </Button>
        ) : undefined
      }
    />
  );
}
