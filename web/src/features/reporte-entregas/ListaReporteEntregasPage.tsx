import { FileWordOutlined, PrinterOutlined, SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { opcionesAno } from '../../shared/lib/periodo';
import { CampoFecha, CampoSelect, CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useDescargarWord, useReporteEntregas } from './api';
import {
  aplicarFiltros,
  consultaInicial,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  puedeBuscar,
  TAMANOS_PAGINA,
} from './consulta-url';
import styles from './reporte-entregas.module.css';
import {
  filtrosSchema,
  PRODUCTOS_ENTREGA,
  SIN_FILTRO,
  TODOS,
  type ConsultaEntregas,
  type Entrega,
  type Filtros,
  type ParametrosHoja,
  type ProductoEntrega,
} from './schemas';

const opcionesProducto = Object.entries(PRODUCTOS_ENTREGA).map(([value, label]) => ({
  value,
  label,
}));
const opcionesAnoProceso = () => [...opcionesAno(), { value: TODOS, label: 'Todos' }];

/** Column titles exactly as lstReporteEntrega.asp; "Fecha Entrega" only for Primera Inscripción. */
function columnasDe(producto: ProductoEntrega): TableColumnsType<Entrega> {
  return [
    { key: 'numero', title: '#', dataIndex: 'numero', align: 'right' },
    {
      key: 'correlativo',
      title: 'Correlativo/Ano',
      dataIndex: 'correlativo',
      className: styles.identificador,
    },
    { key: 'ppu', title: 'PPU', dataIndex: 'ppu' },
    { key: 'fechaRecepcion', title: 'Fecha Recepcion', dataIndex: 'fechaRecepcion' },
    ...(producto === 'P'
      ? [{ key: 'fechaEntrega', title: 'Fecha Entrega', dataIndex: 'fechaEntrega' }]
      : []),
    { key: 'nroFactura', title: 'Nro.Factura', dataIndex: 'nroFactura', align: 'right' },
    { key: 'nroOperacion', title: 'Nro.Operacion', dataIndex: 'nroOperacion' },
  ];
}

/** Reporte de Entregas (lstReporteEntrega.asp): read-only list of the active client, paged in SQL. */
export default function ListaReporteEntregasPage() {
  useRegistroDigitacion('reporteEntregas');
  const sesion = useSesionActiva();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const entregas = useReporteEntregas(consulta);
  const buscado = puedeBuscar(consulta);
  const word = useDescargarWord();
  const { message } = App.useApp();

  // Filters and page live in the URL, so Back returns to the same list.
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
    const inicial = { ...consultaInicial(), pageSize: consulta.pageSize };
    reset(filtrosDe(inicial));
    ir(inicial);
  };

  useAtajos({ F3: () => void buscar() });

  const cambiarTabla: TableProps<Entrega>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      pageSize,
      page: pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  // The sheet is of one delivery, so it needs its number and one year (the filters applied).
  const conEntrega = (accion: (parametros: ParametrosHoja) => void) => () => {
    const { producto, ano, nroEntrega } = consulta;
    if (nroEntrega === undefined || ano === TODOS) {
      void message.warning(
        'Busque por Nro.Entrega y un Año Proceso (no "Todos") para esta opción.',
      );
      return;
    }
    accion({ producto, ano, nroEntrega });
  };

  const generarWord = conEntrega((parametros) => {
    word.mutate(parametros, { onError: (error) => void message.error(error.message) });
  });

  const imprimir = conEntrega(({ producto, ano, nroEntrega }) => {
    window.open(
      `/reporte-entregas/imprimir/${producto}/${String(ano)}/${String(nroEntrega)}`,
      '_blank',
      'noopener',
    );
  });

  // As the ASP, only with results.
  const hayResultados = buscado && (entregas.data?.total ?? 0) > 0;

  const acciones = (
    <>
      {hayResultados && (
        <>
          <Button icon={<FileWordOutlined />} loading={word.isPending} onClick={generarWord}>
            Generar Word
          </Button>
          <Button icon={<PrinterOutlined />} onClick={imprimir}>
            Imprimir
          </Button>
        </>
      )}
      <Button type="primary" icon={<SearchOutlined />} onClick={() => void buscar()}>
        Buscar (F3)
      </Button>
    </>
  );

  const vacio = buscado ? 'No se encontraron resultados.' : `${SIN_FILTRO} y presione Buscar.`;

  return (
    <>
      <EncabezadoPantalla
        titulo="Listado de entregas"
        ayuda={`Entregas de ${sesion.cliente?.nombre ?? 'el cliente activo'}: ${PRODUCTOS_ENTREGA[consulta.producto]}. Indique el N° de entrega o una de las fechas.`}
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoSelect
            control={control}
            name="producto"
            label="Productos"
            options={opcionesProducto}
            required
          />
          <CampoTexto control={control} name="nroEntrega" label="Nro.Entrega" maxLength={9} />
          <CampoFecha control={control} name="fechaEntrega" label="Fecha Entrega" />
          <CampoFecha
            control={control}
            name="fechaRecepcion"
            label="Fecha Recepción Banco"
            help="Busca por la fecha de carga del banco, como el sistema anterior."
          />
          <CampoSelect
            control={control}
            name="ano"
            label="Año Proceso"
            options={opcionesAnoProceso()}
            searchable
            required
          />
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
          rowKey="id"
          size="small"
          columns={columnasDe(consulta.producto)}
          dataSource={buscado ? (entregas.data?.items ?? []) : []}
          loading={buscado && entregas.isFetching}
          onChange={cambiarTabla}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total: buscado ? (entregas.data?.total ?? 0) : 0,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (total, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${total}`,
          }}
          sticky
          scroll={{ x: 800 }}
          locale={{ emptyText: vacio }}
        />
      )}
    </>
  );
}
