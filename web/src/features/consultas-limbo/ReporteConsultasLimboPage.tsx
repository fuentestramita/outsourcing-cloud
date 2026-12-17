import { SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { CampoFecha, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { useConsultasLimbo } from './api';
import {
  aplicarFiltros,
  consultaInicial,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  TAMANOS_PAGINA,
} from './consulta-url';
import styles from './consultas-limbo.module.css';
import { filtrosSchema, type ConsultaLimbo, type ConsultaReporte, type Filtros } from './schemas';

type Fila = ConsultaLimbo & { clave: string };

const numero = new Intl.NumberFormat('es-CL');

// Columns and titles as in lstReporteConsultasLimbo.asp (CLAUDE.md §10.1).
const columnas: TableColumnsType<Fila> = [
  { key: 'cliente', title: 'Cliente', dataIndex: 'cliente', className: styles.identificador },
  { key: 'usuario', title: 'Usuario', dataIndex: 'usuario' },
  { key: 'fecha', title: 'Fecha', dataIndex: 'fecha' },
  {
    key: 'resultados',
    title: 'Registros obtenidos',
    dataIndex: 'resultados',
    align: 'right',
    render: (n: number) => numero.format(n),
  },
];

/** Reporte de consultas Limbo (lstReporteConsultasLimbo.asp): queries of the client's Limbo users. */
export default function ReporteConsultasLimboPage() {
  const sesion = useSesionActiva();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const consultas = useConsultasLimbo(consulta);

  // Filters and page live in the URL, so Back returns to the same list.
  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  const ir = (siguiente: ConsultaReporte) => {
    setParams(escribirConsulta(siguiente));
  };

  const buscar = handleSubmit((filtros) => {
    ir(aplicarFiltros(consulta, filtros));
  });

  const limpiar = () => {
    const inicial = { ...consultaInicial(), pageSize: consulta.pageSize };
    reset(filtrosDe(inicial));
    ir(inicial);
  };

  useAtajos({ F3: () => void buscar() });

  const cambiarTabla: TableProps<Fila>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      pageSize,
      page: pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  const filas: Fila[] = (consultas.data?.items ?? []).map((c, i) => ({
    ...c,
    clave: `${String(consulta.page)}-${String(i)}`,
  }));

  const acciones = (
    <Button icon={<SearchOutlined />} onClick={() => void buscar()}>
      Buscar (F3)
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Reporte de consultas Limbo"
        ayuda={`Consultas hechas en Limbo por los usuarios de ${sesion.cliente?.nombre ?? 'el cliente activo'}, de la más reciente a la más antigua. Los campos marcados con * son obligatorios.`}
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoFecha control={control} name="desde" label="Fecha desde" required />
          <CampoFecha control={control} name="hasta" label="Fecha hasta" required />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {consultas.isError ? (
        <ErrorCarga error={consultas.error} onReintentar={() => void consultas.refetch()} />
      ) : (
        <Table<Fila>
          className={styles.tabla}
          rowKey="clave"
          size="small"
          columns={columnas}
          dataSource={filas}
          loading={consultas.isFetching}
          onChange={cambiarTabla}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total: consultas.data?.total ?? 0,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (total, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${total}`,
          }}
          sticky
          locale={{
            emptyText: `No hay consultas entre el ${consulta.desde} y el ${consulta.hasta}.`,
          }}
        />
      )}
    </>
  );
}
