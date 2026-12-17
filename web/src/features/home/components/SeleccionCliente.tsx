import { Alert, App, Button, Spin } from 'antd';
import { useState } from 'react';
import { useStatus } from '../../../shared/ui/status/use-status';
import { useSeleccionarCliente } from '../../auth/hooks/use-sesion';
import type { Sesion } from '../../auth/types';
import type { Cliente } from '../../clientes/api/clientes-api';
import { useClientes } from '../../clientes/hooks/use-clientes';
import styles from './SeleccionCliente.module.css';

/** Client logos live in web/public/logos-clientes, by the file name the API gives. */
function urlLogo(logo: string): string {
  return `${import.meta.env.BASE_URL}logos-clientes/${encodeURIComponent(logo)}`;
}

/**
 * Chooses the client the user works with by pressing its logo, as on the ASP home page. The API
 * checks the client and keeps it in the session.
 */
export function SeleccionCliente({ sesion }: { sesion: Sesion }) {
  const clientes = useClientes();
  const seleccionar = useSeleccionarCliente();
  const { message } = App.useApp();
  const { setStatus } = useStatus();
  const [sinLogo, setSinLogo] = useState<ReadonlySet<number>>(new Set());

  function elegir(cliente: Cliente) {
    seleccionar.mutate(cliente.id, {
      onSuccess: () => {
        const texto = `Cliente activo: ${cliente.nombre}`;
        setStatus(texto);
        void message.success(texto);
      },
      onError: (error) => {
        setStatus(error.message, 'error');
      },
    });
  }

  if (clientes.isPending) return <Spin aria-label="Cargando clientes" />;

  if (clientes.isError) {
    return (
      <Alert
        type="error"
        showIcon
        title="No se pudo cargar la lista de clientes"
        action={
          <Button size="small" onClick={() => void clientes.refetch()}>
            Reintentar
          </Button>
        }
      />
    );
  }

  if (clientes.data.length === 0) {
    return <Alert type="info" showIcon title="No hay clientes activos." />;
  }

  return (
    <fieldset className={styles.grupo} aria-busy={seleccionar.isPending}>
      <legend className={styles.legend}>Clientes</legend>
      {seleccionar.isError && (
        <Alert type="error" showIcon role="alert" title={seleccionar.error.message} />
      )}
      <ul className={styles.lista}>
        {clientes.data.map((cliente) => {
          const activo = sesion.cliente?.id === cliente.id;
          const conLogo = cliente.logo !== null && !sinLogo.has(cliente.id);
          return (
            <li key={cliente.id}>
              <button
                type="button"
                className={styles.cliente}
                aria-pressed={activo}
                disabled={seleccionar.isPending}
                onClick={() => {
                  elegir(cliente);
                }}
              >
                {conLogo && cliente.logo ? (
                  <img
                    src={urlLogo(cliente.logo)}
                    alt={cliente.nombre}
                    className={styles.logo}
                    onError={() => {
                      setSinLogo((actual) => new Set(actual).add(cliente.id));
                    }}
                  />
                ) : (
                  <span className={styles.nombre}>{cliente.nombre}</span>
                )}
                {activo && <span className={styles.marca}>Seleccionado</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
