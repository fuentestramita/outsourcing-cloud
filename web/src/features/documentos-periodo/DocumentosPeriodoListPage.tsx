import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { nombreMes, OPCIONES_MES, opcionesAno } from '../../shared/lib/periodo';
import { OPCIONES_PRODUCTO } from '../../shared/lib/productos';
import { CampoSelect, CampoTexto, CeldaPdf, columnaPdf, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import { useDocumentosPeriodo } from './api';
import type { ConfigDocumentoPeriodo } from './config';
import {
  aplicarFiltros,
  CONSULTA_INICIAL,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  TAMANOS_PAGINA,
} from './consulta-url';
import styles from './documentos-periodo.module.css';
import {
  filtrosSchema,
  type ConsultaDocumentosPeriodo,
  type FilaDocumentoPeriodo,
  type Filtros,
  type Orden,
} from './schemas';

const opcionesProducto = [{ value: '', label: 'Todos los productos' }, ...OPCIONES_PRODUCTO];
const opcionesMes = [{ value: '', label: 'Todos los meses' }, ...OPCIONES_MES];
const opcionesFiltroAno = [{ value: '', label: 'Todos los años' }, ...opcionesAno()];

function columnas(
  config: ConfigDocumentoPeriodo,
  consulta: ConsultaDocumentosPeriodo,
): TableColumnsType<FilaDocumentoPeriodo> {
  const orden = (clave: Orden) =>
    consulta.orden === clave ? (consulta.dir === 'asc' ? 'ascend' : 'descend') : null;
  return [
    {
      key: 'producto',
      title: 'Tipo Producto',
      dataIndex: 'productoNombre',
      sorter: true,
      sortOrder: orden('producto'),
      render: (nombre: string, documento) => (
        <Link to={`/${config.recurso}/${documento.id}`} className={styles.identificador}>
          {nombre}
        </Link>
      ),
    },
    { key: 'mes', title: 'Mes', render: (_, d) => (d.mes ? nombreMes(d.mes) : '') },
    {
      // Sorting by year sorts by period (year and month).
      key: 'periodo',
      title: 'Año',
      dataIndex: 'ano',
      sorter: true,
      sortOrder: orden('periodo'),
    },
    ...(config.conFactura
      ? [{ key: 'nroFactura', title: 'Nro.Factura', dataIndex: 'nroFactura' }]
      : []),
    { key: 'correlativos', title: 'Correlativos', dataIndex: 'correlativos' },
    {
      // A red icon when the file exists; empty when it does not.
      key: 'pdf',
      ...columnaPdf('PDF'),
      render: (_, d) => <CeldaPdf enlace={d.enlacePdf} />,
    },
  ];
}

/** List with filters, paged and sorted in the API. Buttons only above (CLAUDE.md §7.1). */
export function DocumentosPeriodoListPage({ config }: { config: ConfigDocumentoPeriodo }) {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const documentos = useDocumentosPeriodo(config.recurso, consulta);
  const puedeEditar = tienePermiso(sesion, config.permisos.editar);

  // Filters, page and order live in the URL, so Back returns to the same list.
  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  const ir = (siguiente: ConsultaDocumentosPeriodo) => {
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

  const cambiarTabla: TableProps<FilaDocumentoPeriodo>['onChange'] = (paginacion, _f, sorter) => {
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
    consulta.producto ??
    consulta.mes ??
    consulta.ano ??
    consulta.correlativo ??
    consulta.nroFactura,
  );

  const acciones = (
    <>
      {puedeEditar && (
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => void navigate(`/${config.recurso}/nueva`)}
        >
          {config.botonAgregar}
        </Button>
      )}
      <Button icon={<SearchOutlined />} onClick={() => void buscar()}>
        Buscar (F3)
      </Button>
    </>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo={config.titulo}
        ayuda={config.ayudaLista(sesion.cliente?.nombre ?? 'el cliente activo')}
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
          <CampoTexto
            control={control}
            name="correlativo"
            label="Correlativo"
            maxLength={4}
            help="Un número; busca en la lista de correlativos."
          />
          {config.conFactura && (
            <CampoTexto control={control} name="nroFactura" label="N° factura" maxLength={20} />
          )}
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {documentos.isError ? (
        <ErrorCarga error={documentos.error} onReintentar={() => void documentos.refetch()} />
      ) : (
        <Table<FilaDocumentoPeriodo>
          className={styles.tabla}
          rowKey="id"
          size="small"
          columns={columnas(config, consulta)}
          dataSource={documentos.data?.items ?? []}
          loading={documentos.isFetching}
          onChange={cambiarTabla}
          sortDirections={['descend', 'ascend']}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total: documentos.data?.total ?? 0,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (total, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${total}`,
          }}
          sticky
          scroll={{ x: 720 }}
          locale={{
            emptyText: hayFiltros ? config.textos.sinResultados : config.textos.sinDocumentos,
          }}
        />
      )}
    </>
  );
}
