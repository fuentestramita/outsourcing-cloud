import { PrinterOutlined } from '@ant-design/icons';
import { Alert, Button, Spin } from 'antd';
import { useHref } from 'react-router';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { usePendientes } from './api';
import styles from './despacho-correo.module.css';
import { RUTA_IMPRIMIR } from './schemas';

/** Imprimir Despacho Correo Masivo: the pending sheets of every client, in their own window. */
export default function DespachoMasivoPage() {
  const pendientes = usePendientes();
  const hrefImprimir = useHref(RUTA_IMPRIMIR);
  const total = pendientes.data?.total ?? 0;

  const imprimir = () => {
    window.open(hrefImprimir, '_blank', 'popup=yes');
  };

  const acciones = (
    <Button
      type="primary"
      icon={<PrinterOutlined />}
      onClick={imprimir}
      disabled={!pendientes.isSuccess || total === 0}
    >
      Imprimir
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Imprimir despacho correo masivo"
        ayuda="Una hoja por cada trámite o documento pendiente de despacho por correo, de todos los clientes."
        acciones={acciones}
      />
      {pendientes.isPending && <Spin aria-label="Cargando" />}
      {pendientes.isError && (
        <ErrorCarga error={pendientes.error} onReintentar={() => void pendientes.refetch()} />
      )}
      {pendientes.isSuccess && (
        <section className={styles.resumen} aria-live="polite">
          <p>
            {total === 0
              ? 'No hay despachos pendientes de impresión.'
              : `Despachos pendientes: ${String(total)}.`}
          </p>
          {total > 0 && (
            <Alert
              type="warning"
              showIcon
              title="Al abrir la impresión, todos estos despachos quedan marcados como impresos y no vuelven a aparecer aquí, aunque se cancele la impresión. Para volver a imprimir uno, use re-Imprimir Despacho Correo."
            />
          )}
        </section>
      )}
    </>
  );
}
