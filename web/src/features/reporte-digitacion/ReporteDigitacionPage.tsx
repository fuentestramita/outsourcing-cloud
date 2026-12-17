import { SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { CampoFecha, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useReporteDigitacion } from './api';
import {
  consultaInicial,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  TAMANOS_PAGINA,
} from './consulta-url';
import styles from './reporte-digitacion.module.css';
import { filtrosSchema, type ConsultaDigitacion, type Digitacion, type Filtros } from './schemas';

/** Column titles exactly as lstReporteDigitacion.asp. */
const columnas: TableColumnsType<Digitacion> = [
  { key: 'numero', title: '#', dataIndex: 'numero', align: 'right' },
  { key: 'usuario', title: 'Usuario', dataIndex: 'usuario', className: styles.identificador },
  { key: 'formulario', title: 'Formulario', dataIndex: 'formulario' },
  { key: 'tiempo', title: 'Tiempo', dataIndex: 'tiempo', align: 'right' },
  { key: 'inicio', title: 'Fecha Hora Inicio', dataIndex: 'inicio' },
  { key: 'equipo', title: 'Equipo', dataIndex: 'equipo' },
];

/** Reporte de Digitación (lstReporteDigitacion.asp): time each user spent on each screen. */
export default function ReporteDigitacionPage() {
  useRegistroDigitacion('reporteDigitacion');
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const lista = useReporteDigitacion(consulta);

  // Filters and page live in the URL, so Back returns to the same list.
  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  const ir = (siguiente: ConsultaDigitacion) => {
    setParams(escribirConsulta(siguiente));
  };

  const buscar = handleSubmit((filtros) => {
    ir({ ...consulta, ...filtros, page: 1 });
  });

  const limpiar = () => {
    const inicial = { ...consultaInicial(), pageSize: consulta.pageSize };
    reset(filtrosDe(inicial));
    ir(inicial);
  };

  useAtajos({ F3: () => void buscar() });

  const cambiarTabla: TableProps<Digitacion>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      pageSize,
      page: pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  const acciones = (
    <Button type="primary" icon={<SearchOutlined />} onClick={() => void buscar()}>
      Buscar (F3)
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Reporte digitación"
        ayuda="Tiempo que cada usuario estuvo en cada pantalla, de todos los clientes, entre las fechas indicadas."
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoFecha control={control} name="fechaInicio" label="Fecha Inicio" required />
          <CampoFecha control={control} name="fechaFin" label="Fecha Fin" required />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {lista.isError ? (
        <ErrorCarga error={lista.error} onReintentar={() => void lista.refetch()} />
      ) : (
        <Table<Digitacion>
          className={styles.tabla}
          rowKey="numero"
          size="small"
          columns={columnas}
          dataSource={lista.data?.items ?? []}
          loading={lista.isFetching}
          onChange={cambiarTabla}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total: lista.data?.total ?? 0,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (total, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${total}`,
          }}
          sticky
          scroll={{ x: 800 }}
          locale={{ emptyText: 'No hay registros de digitación entre esas fechas.' }}
        />
      )}
    </>
  );
}
