import { FileExcelOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Table, Tag, type TableColumnsType, type TableProps } from 'antd';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { formatearRut } from '../../shared/lib/rut';
import {
  CampoCasilla,
  CampoFecha,
  CampoTexto,
  CeldaPdf,
  columnaPdf,
  GrupoCampos,
} from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import { useAsignarChileExpress, useDocumentos, useExportarDocumentos } from './api';
import {
  aplicarFiltros,
  consultaInicial,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  TAMANOS_PAGINA,
} from './consulta-url';
import styles from './documentos.module.css';
import {
  asignarSchema,
  filtrosSchema,
  type Asignar,
  type ConsultaDocumentos,
  type DocumentoListado,
  type Filtros,
} from './schemas';

// Columns and titles as in vwDocumentos.asp (CLAUDE.md §10.1). The "Excel ChilExpress" mark has
// no visible title there; it keeps one for screen readers.

const columnas: TableColumnsType<DocumentoListado> = [
  {
    key: 'chileExpress',
    title: <span className="visually-hidden-focusable">Excel ChilExpress</span>,
    render: (_, d) => (
      <input
        type="checkbox"
        checked={d.chileExpress}
        readOnly
        disabled
        aria-label={`Excel ChilExpress ${d.nroOperacion}: ${d.chileExpress ? 'marcado' : 'sin marca'}`}
      />
    ),
  },
  { key: 'rutCliente', title: 'Rut Cliente', dataIndex: 'rutCliente' },
  {
    key: 'nroOperacion',
    title: 'Nro.Operación',
    className: styles.identificador,
    render: (_, d) => (
      <Link to={`/documentos/${String(d.id)}`}>{d.nroOperacion || 'Sin N° operación'}</Link>
    ),
  },
  { key: 'fechaRecepcionBanco', title: 'Fecha Recepción Banco', dataIndex: 'fechaRecepcionBanco' },
  {
    key: 'codigoDespachoCorreo',
    title: 'Código Despacho Correo',
    dataIndex: 'codigoDespachoCorreo',
  },
  { key: 'claveCorreo', title: 'Código ChileExpress', dataIndex: 'claveCorreo' },
  {
    key: 'estadoEntrega',
    title: 'Estado Entrega',
    render: (_, d) => (d.estadoEntrega ? <Tag color="green">Entrega Efectuada</Tag> : null),
  },
  { key: 'observacion', title: 'Observación Entrega', dataIndex: 'observacion' },
  // A red icon when the file exists; empty when it does not.
  {
    key: 'pdfDespachoCorreo',
    ...columnaPdf('PDF Despacho Correo'),
    render: (_, d) => <CeldaPdf enlace={d.enlaceDespachoCorreo} />,
  },
  {
    key: 'pdfChileExpress',
    ...columnaPdf('PDF ChileExpress'),
    render: (_, d) => <CeldaPdf enlace={d.enlaceChileExpress} />,
  },
];

/** Documentos (vwDocumentos.asp): documents that are not vehicles, of every client, paged in SQL. */
export default function ListaDocumentosPage() {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const documentos = useDocumentos(consulta);
  const exportar = useExportarDocumentos();
  const asignar = useAsignarChileExpress();
  const [seleccion, setSeleccion] = useState<number[]>([]);
  const puedeEditar = tienePermiso(sesion, 'documentos.editar');

  // Filters and page live in the URL, so Back returns to the same list.
  const filtros = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });
  const formAsignar = useForm<Asignar>({
    resolver: zodResolver(asignarSchema),
    defaultValues: { claveCorreo: '' },
  });

  const ir = (siguiente: ConsultaDocumentos) => {
    setSeleccion([]);
    setParams(escribirConsulta(siguiente));
  };

  const buscar = filtros.handleSubmit((f) => {
    ir(aplicarFiltros(consulta, f));
  });

  const limpiar = () => {
    const inicial = { ...consultaInicial(), pageSize: consulta.pageSize };
    filtros.reset(filtrosDe(inicial));
    ir(inicial);
  };

  const nuevo = () => void navigate('/documentos/nuevo');

  useAtajos({ F3: () => void buscar() });

  const cambiarTabla: TableProps<DocumentoListado>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      pageSize,
      page: pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  const descargar = () => {
    exportar.mutate(consulta, {
      onError: (error) => void message.error(error.message),
    });
  };

  const confirmarAsignar = formAsignar.handleSubmit(({ claveCorreo }) => {
    if (seleccion.length === 0) {
      void message.warning('Seleccione los documentos en la tabla.');
      return;
    }
    modal.confirm({
      title: `¿Asignar el código ${claveCorreo} a ${String(seleccion.length)} documento(s)?`,
      content:
        'Además se quitará la marca "Excel ChilExpress" de todos los documentos, como en el sistema anterior.',
      okText: 'Asignar',
      cancelText: 'Cancelar',
      onOk: () =>
        asignar.mutateAsync({ ids: seleccion, claveCorreo }).then(
          ({ actualizados }) => {
            const texto = `Código asignado a ${String(actualizados)} documento(s)`;
            setStatus(texto);
            void message.success(texto);
            setSeleccion([]);
            formAsignar.reset();
          },
          (error: unknown) => {
            const texto = error instanceof Error ? error.message : 'No se pudo asignar';
            setStatus(texto, 'error');
            void message.error(texto);
          },
        ),
    });
  });

  const sinDatos = documentos.data?.total === 0;
  const acciones = (
    <>
      {puedeEditar && (
        <Button type="primary" icon={<PlusOutlined />} onClick={nuevo}>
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
        titulo="Documentos"
        ayuda="Documentos que no son vehículos, de todos los clientes, del más reciente al más antiguo."
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoTexto
            control={filtros.control}
            name="nroOperacion"
            label="N° operación"
            maxLength={15}
          />
          <CampoTexto
            control={filtros.control}
            name="rut"
            label="RUT cliente"
            maxLength={12}
            placeholder="12.345.678-5"
            format={formatearRut}
          />
          <CampoFecha control={filtros.control} name="desde" label="Recepción desde" />
          <CampoFecha control={filtros.control} name="hasta" label="Recepción hasta" />
          <CampoCasilla
            control={filtros.control}
            name="soloEntregados"
            label="Estado"
            texto="Solo entregas efectuadas"
          />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
            <Button
              className={styles.exportar}
              icon={<FileExcelOutlined />}
              onClick={descargar}
              loading={exportar.isPending}
              disabled={sinDatos}
            >
              Exportar a Excel
            </Button>
          </div>
        </GrupoCampos>
      </form>

      {puedeEditar && (
        <form onSubmit={(event) => void confirmarAsignar(event)} noValidate>
          <GrupoCampos legend="Asignar código ChileExpress a los seleccionados">
            <CampoTexto
              control={formAsignar.control}
              name="claveCorreo"
              label="Código ChileExpress"
              maxLength={16}
            />
            <div className={styles.botonesFiltro}>
              <Button htmlType="submit" loading={asignar.isPending}>
                Asignar a {seleccion.length} seleccionado(s)
              </Button>
            </div>
          </GrupoCampos>
        </form>
      )}

      {documentos.isError ? (
        <ErrorCarga error={documentos.error} onReintentar={() => void documentos.refetch()} />
      ) : (
        <Table<DocumentoListado>
          className={styles.tabla}
          rowKey="id"
          size="small"
          columns={columnas}
          dataSource={documentos.data?.items ?? []}
          loading={documentos.isFetching}
          onChange={cambiarTabla}
          {...(puedeEditar
            ? {
                rowSelection: {
                  selectedRowKeys: seleccion,
                  onChange: (claves) => {
                    setSeleccion(claves.map(Number));
                  },
                  getTitleCheckboxProps: () => ({ 'aria-label': 'Seleccionar toda la página' }),
                  getCheckboxProps: (d) => ({
                    'aria-label': `Seleccionar ${d.nroOperacion || 'documento sin N° operación'}`,
                  }),
                },
              }
            : {})}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total: documentos.data?.total ?? 0,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (total, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${total}`,
          }}
          sticky
          scroll={{ x: 1100 }}
          locale={{
            emptyText: sinDatos ? 'No hay documentos con los filtros indicados.' : ' ',
          }}
        />
      )}
    </>
  );
}
