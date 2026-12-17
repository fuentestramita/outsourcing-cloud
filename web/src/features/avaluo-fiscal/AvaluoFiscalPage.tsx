import { FileExcelOutlined } from '@ant-design/icons';
import { App, Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useSearchParams } from 'react-router';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useAvaluoFiscal, useExportarAvaluoFiscal, type Avaluo, type ConsultaAvaluo } from './api';
import styles from './avaluo-fiscal.module.css';

const TAMANOS_PAGINA = [25, 50, 100];
const PAGINA_POR_DEFECTO = 50;

const pesos = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
const tasa = new Intl.NumberFormat('es-CL', { minimumFractionDigits: 1 });
const formato = (f: Intl.NumberFormat) => (n: number | null) => (n === null ? '' : f.format(n));

// Column titles as in the file of lstAvaluoFiscal.asp (CLAUDE.md §10.1).
const columnas: TableColumnsType<Fila> = [
  { key: 'ppu', title: 'PPU', dataIndex: 'ppu', className: styles.identificador },
  { key: 'nroOperacion', title: 'Nro.Operacion', dataIndex: 'nroOperacion' },
  {
    key: 'avaluoFiscal',
    title: 'Avaluo Fiscal',
    dataIndex: 'avaluoFiscal',
    align: 'right',
    render: formato(pesos),
  },
  { key: 'tasa', title: 'Tasa', dataIndex: 'tasa', align: 'right', render: formato(tasa) },
  {
    key: 'derechoMunicipal',
    title: 'Derecho Municipal',
    dataIndex: 'derechoMunicipal',
    align: 'right',
    render: formato(pesos),
  },
];

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

function leerConsulta(params: URLSearchParams): ConsultaAvaluo {
  const tamano = entero(params.get('pageSize'), 1, 100);
  return {
    page: entero(params.get('page'), 1, 1_000_000) ?? 1,
    pageSize: tamano && TAMANOS_PAGINA.includes(tamano) ? tamano : PAGINA_POR_DEFECTO,
  };
}

type Fila = Avaluo & { clave: string };

/** Avalúo fiscal (lstAvaluoFiscal.asp): accepted transfers with their fiscal value, and Excel. */
export default function AvaluoFiscalPage() {
  useRegistroDigitacion('avaluoFiscal');
  const sesion = useSesionActiva();
  const { message } = App.useApp();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const avaluos = useAvaluoFiscal(consulta);
  const exportar = useExportarAvaluoFiscal();

  const cambiarTabla: TableProps<Fila>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    const page = pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1);
    const siguiente: Record<string, string> = {};
    if (page !== 1) siguiente.page = String(page);
    if (pageSize !== PAGINA_POR_DEFECTO) siguiente.pageSize = String(pageSize);
    setParams(siguiente);
  };

  const descargar = () => {
    exportar.mutate(undefined, {
      onError: (error) => void message.error(error.message),
    });
  };

  // A plate and operation can repeat, so the key is the position in the page.
  const filas: Fila[] = (avaluos.data?.items ?? []).map((a, i) => ({
    ...a,
    clave: `${String(consulta.page)}-${String(i)}`,
  }));
  const sinDatos = avaluos.data?.total === 0;
  const acciones = (
    <Button
      type="primary"
      icon={<FileExcelOutlined />}
      onClick={descargar}
      loading={exportar.isPending}
      disabled={sinDatos}
    >
      Exportar a Excel
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Avalúo fiscal"
        ayuda={`Transferencias aceptadas de ${sesion.cliente?.nombre ?? 'el cliente activo'} con avalúo fiscal, ordenadas por PPU.`}
        acciones={acciones}
      />

      {avaluos.isError ? (
        <ErrorCarga error={avaluos.error} onReintentar={() => void avaluos.refetch()} />
      ) : (
        <Table<Fila>
          className={styles.tabla}
          rowKey="clave"
          size="small"
          columns={columnas}
          dataSource={filas}
          loading={avaluos.isFetching}
          onChange={cambiarTabla}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total: avaluos.data?.total ?? 0,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (total, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${total}`,
          }}
          sticky
          locale={{ emptyText: sinDatos ? 'No hay datos para generar el archivo.' : ' ' }}
        />
      )}
    </>
  );
}
