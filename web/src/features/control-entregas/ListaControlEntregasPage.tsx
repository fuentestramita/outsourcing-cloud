import { SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { nombreMes, OPCIONES_MES, opcionesAno } from '../../shared/lib/periodo';
import { OPCIONES_PRODUCTO } from '../../shared/lib/productos';
import { CampoSelect, CampoTexto, CeldaPdf, columnaPdf, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { useEntregas } from './api';
import styles from './control-entregas.module.css';
import {
  aplicarFiltros,
  CONSULTA_INICIAL,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  TAMANOS_PAGINA,
} from './consulta-url';
import {
  filtrosSchema,
  type ConsultaEntregas,
  type Entrega,
  type Filtros,
  type Orden,
} from './schemas';

const opcionesProducto = [{ value: '', label: 'Todos los productos' }, ...OPCIONES_PRODUCTO];
const opcionesMes = [{ value: '', label: 'Todos los meses' }, ...OPCIONES_MES];
const opcionesFiltroAno = [{ value: '', label: 'Todos los años' }, ...opcionesAno()];

// Column titles as in lstControlEntregas.asp (CLAUDE.md §10.1).
function columnas(consulta: ConsultaEntregas): TableColumnsType<Entrega> {
  const orden = (clave: Orden) =>
    consulta.orden === clave ? (consulta.dir === 'asc' ? 'ascend' : 'descend') : null;
  return [
    {
      key: 'producto',
      title: 'Tipo Producto',
      dataIndex: 'productoNombre',
      sorter: true,
      sortOrder: orden('producto'),
      className: styles.identificador,
    },
    { key: 'mes', title: 'Mes', render: (_, e) => (e.mes ? nombreMes(e.mes) : '') },
    {
      // Sorting by year sorts by period (year and month).
      key: 'periodo',
      title: 'Año',
      dataIndex: 'ano',
      sorter: true,
      sortOrder: orden('periodo'),
    },
    {
      key: 'correlativo',
      title: 'Correlativo',
      dataIndex: 'correlativo',
      align: 'right',
      sorter: true,
      sortOrder: orden('correlativo'),
    },
    {
      // A red icon when the file exists; empty when it does not.
      key: 'pdf',
      ...columnaPdf('PDF'),
      render: (_, e) => <CeldaPdf enlace={e.enlacePdf} />,
    },
  ];
}

const claveFila = (e: Entrega) => `${e.producto}-${e.ano ?? 0}-${e.mes ?? 0}-${e.correlativo}`;

/** Control de entregas (lstControlEntregas.asp): read-only list, paged and sorted in the API. */
export default function ListaControlEntregasPage() {
  const sesion = useSesionActiva();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const entregas = useEntregas(consulta);

  // Filters, page and order live in the URL, so Back returns to the same list.
  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  const ir = (siguiente: ConsultaEntregas) => {
    setParams(escribirConsulta(siguiente));
  };

  const buscar = handleSubmit((filtros) => {
    ir(aplicarFiltros(consulta, filtros));
  });

  const limpiar = () => {
    reset(filtrosDe(CONSULTA_INICIAL));
    ir({ ...CONSULTA_INICIAL, pageSize: consulta.pageSize });
  };

  useAtajos({ F3: () => void buscar() });

  const cambiarTabla: TableProps<Entrega>['onChange'] = (paginacion, _filtros, sorter) => {
    const columna = Array.isArray(sorter) ? sorter[0] : sorter;
    const clave = columna?.order ? (columna.columnKey as Orden) : CONSULTA_INICIAL.orden;
    const dir = columna?.order === 'ascend' ? 'asc' : 'desc';
    const cambiaOrden = clave !== consulta.orden || dir !== consulta.dir;
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      orden: clave,
      dir,
      pageSize,
      page: cambiaOrden || pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  const hayFiltros = Boolean(
    consulta.producto ?? consulta.mes ?? consulta.ano ?? consulta.desde ?? consulta.hasta,
  );

  const acciones = (
    <Button icon={<SearchOutlined />} onClick={() => void buscar()}>
      Buscar (F3)
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Control de entregas"
        ayuda={`Entregas de ${sesion.cliente?.nombre ?? 'el cliente activo'} por producto, período y correlativo.`}
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoSelect
            control={control}
            name="producto"
            label="Producto"
            options={opcionesProducto}
          />
          <CampoSelect control={control} name="mes" label="Mes" options={opcionesMes} />
          <CampoSelect
            control={control}
            name="ano"
            label="Año"
            options={opcionesFiltroAno}
            searchable
          />
          <CampoTexto control={control} name="desde" label="Correlativo desde" maxLength={4} />
          <CampoTexto control={control} name="hasta" label="Correlativo hasta" maxLength={4} />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {entregas.isError ? (
        <ErrorCarga error={entregas.error} onReintentar={() => void entregas.refetch()} />
      ) : (
        <Table<Entrega>
          className={styles.tabla}
          rowKey={claveFila}
          size="small"
          columns={columnas(consulta)}
          dataSource={entregas.data?.items ?? []}
          loading={entregas.isFetching}
          onChange={cambiarTabla}
          sortDirections={['descend', 'ascend']}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total: entregas.data?.total ?? 0,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (total, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${total}`,
          }}
          sticky
          scroll={{ x: 720 }}
          locale={{
            emptyText: hayFiltros
              ? 'No hay entregas con los filtros indicados.'
              : 'El cliente no tiene entregas registradas.',
          }}
        />
      )}
    </>
  );
}
