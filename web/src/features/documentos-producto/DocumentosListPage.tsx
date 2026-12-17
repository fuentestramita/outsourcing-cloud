import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Table, type TableColumnsType } from 'antd';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { esCodigoProducto, OPCIONES_PRODUCTO } from '../../shared/lib/productos';
import { CampoSelect, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import type { ConfigDocumentoProducto } from './config';
import styles from './documentos-producto.module.css';
import { useDocumentos } from './hooks';
import type { DocumentoProducto } from './schemas';

interface Filtros {
  producto: string;
}

const opcionesFiltro = [{ value: '', label: 'Todos los productos' }, ...OPCIONES_PRODUCTO];

const comparar = (a: string, b: string) => a.localeCompare(b, 'es');

function columnas(recurso: string): TableColumnsType<DocumentoProducto> {
  return [
    {
      title: 'Producto',
      dataIndex: 'productoNombre',
      sorter: (a, b) => comparar(a.productoNombre, b.productoNombre),
      render: (nombre: string, documento) => (
        <Link to={`/${recurso}/${documento.id}`} className={styles.identificador}>
          {nombre}
        </Link>
      ),
    },
    {
      title: 'Descripción',
      dataIndex: 'descripcion',
      sorter: (a, b) => comparar(a.descripcion, b.descripcion),
    },
    { title: 'PDF', dataIndex: 'pdf', render: (pdf: string | null) => pdf ?? '' },
  ];
}

/** List with a product filter (in the URL), without paging: each client has few documents. */
export function DocumentosListPage({ config }: { config: ConfigDocumentoProducto }) {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const productoUrl = params.get('producto');
  const producto = esCodigoProducto(productoUrl) ? productoUrl : undefined;
  const documentos = useDocumentos(config.recurso, producto);
  const puedeEditar = tienePermiso(sesion, config.permisos.editar);

  // The filter lives in the URL, so the Back button returns to the same list.
  const { control, handleSubmit, reset } = useForm<Filtros>({
    values: { producto: producto ?? '' },
  });

  const buscar = handleSubmit(({ producto: elegido }) => {
    setParams(elegido ? { producto: elegido } : {});
  });

  const limpiar = () => {
    reset({ producto: '' });
    setParams({});
  };

  useAtajos({ F3: () => void buscar() });

  const total = documentos.data?.total ?? 0;
  const [singular, plural] = config.unidad;

  // Lists show the buttons only above (CLAUDE.md §7.1).
  const acciones = (
    <>
      {puedeEditar && (
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => void navigate(`/${config.recurso}/nueva`)}
        >
          Nuevo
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
            options={opcionesFiltro}
          />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {documentos.isError ? (
        <ErrorCarga error={documentos.error} onReintentar={() => void documentos.refetch()} />
      ) : (
        <Table<DocumentoProducto>
          className={styles.tabla}
          rowKey="id"
          size="small"
          columns={columnas(config.recurso)}
          dataSource={documentos.data?.items ?? []}
          loading={documentos.isPending}
          pagination={false}
          sticky
          scroll={{ x: 720 }}
          locale={{
            emptyText: producto ? config.textos.sinDocumentosProducto : config.textos.sinDocumentos,
          }}
          footer={() =>
            documentos.isPending ? 'Cargando…' : `${total} ${total === 1 ? singular : plural}`
          }
        />
      )}
    </>
  );
}
