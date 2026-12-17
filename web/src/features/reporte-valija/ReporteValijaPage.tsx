import { PrinterOutlined } from '@ant-design/icons';
import { Button, Table, type TableColumnsType } from 'antd';
import { useHref } from 'react-router';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useReporteValija } from './api';
import styles from './reporte-valija.module.css';
import { COLUMNAS_VALIJA, RUTA_IMPRIMIR, type Valija } from './schemas';

const columnas: TableColumnsType<Valija> = [
  {
    key: 'numero',
    title: '#',
    align: 'right',
    className: styles.identificador,
    render: (_: unknown, __: Valija, indice: number) => indice + 1,
  },
  ...COLUMNAS_VALIJA.map(({ clave, titulo }) => ({ key: clave, title: titulo, dataIndex: clave })),
];

/** Reporte Valija (lstReporteValija.asp): Primera Inscripción of the active client in the last 24 hours. */
export default function ReporteValijaPage() {
  useRegistroDigitacion('reporteValija');
  const sesion = useSesionActiva();
  const lista = useReporteValija();
  const hrefImprimir = useHref(RUTA_IMPRIMIR);

  // As the ASP: the print view opens in its own window, with only the list.
  const imprimir = () => {
    window.open(hrefImprimir, '_blank', 'popup=yes');
  };

  const filas = lista.data?.items ?? [];
  const acciones = (
    <Button
      type="primary"
      icon={<PrinterOutlined />}
      onClick={imprimir}
      disabled={!lista.isSuccess || filas.length === 0}
    >
      Imprimir
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Reporte valija"
        ayuda={`Primeras inscripciones de ${sesion.cliente?.nombre ?? 'el cliente activo'} digitadas en las últimas 24 horas.`}
        acciones={acciones}
      />

      {lista.isError ? (
        <ErrorCarga error={lista.error} onReintentar={() => void lista.refetch()} />
      ) : (
        <>
          <Table<Valija>
            className={styles.tabla}
            rowKey="id"
            size="small"
            columns={columnas}
            dataSource={filas}
            loading={lista.isFetching}
            pagination={false}
            sticky
            scroll={{ x: 1100 }}
            locale={{
              emptyText: 'No hay primeras inscripciones digitadas en las últimas 24 horas.',
            }}
          />
          {lista.isSuccess && filas.length > 0 && (
            <p className={styles.resumen} role="status">
              {filas.length === 1 ? '1 registro' : `${String(filas.length)} registros`}
            </p>
          )}
        </>
      )}
    </>
  );
}
