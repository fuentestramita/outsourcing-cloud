import { FileExcelOutlined } from '@ant-design/icons';
import { App, Button, Spin } from 'antd';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useDescargarChileExpress, useResumenChileExpress } from './api';
import styles from './chile-express.module.css';

/** Genera Excel ChileExpress (vwChileExpress.asp): file of the documents sent by Chilexpress. */
export default function ChileExpressPage() {
  const { message } = App.useApp();
  const { setStatus } = useStatus();
  const resumen = useResumenChileExpress();
  const descargar = useDescargarChileExpress();
  const total = resumen.data?.total ?? 0;

  const generar = () => {
    descargar.mutate(undefined, {
      onSuccess: () => {
        setStatus('Archivo generado');
      },
      onError: (error) => {
        setStatus(error.message, 'error');
        void message.error(error.message);
      },
    });
  };

  const acciones = (
    <Button
      type="primary"
      icon={<FileExcelOutlined />}
      onClick={generar}
      loading={descargar.isPending}
      disabled={!resumen.isSuccess || total === 0}
    >
      Descargar Archivo
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Genera Excel ChileExpress"
        ayuda="Archivo para Chilexpress con los documentos marcados para envío por Chilexpress, de todos los clientes."
        acciones={acciones}
      />
      {resumen.isPending && <Spin aria-label="Cargando" />}
      {resumen.isError && (
        <ErrorCarga error={resumen.error} onReintentar={() => void resumen.refetch()} />
      )}
      {resumen.isSuccess && (
        <p className={styles.resumen} aria-live="polite">
          {total === 0
            ? 'No hay documentos marcados para Chilexpress.'
            : `Documentos en el archivo: ${total.toLocaleString('es-CL')}.`}
        </p>
      )}
    </>
  );
}
