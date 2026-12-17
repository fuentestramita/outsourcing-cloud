import { SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { opcionesAno } from '../../shared/lib/periodo';
import { OPCIONES_PRODUCTO } from '../../shared/lib/productos';
import { CampoFecha, CampoSelect, CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useHistoricoCarga } from './api';
import {
  aplicarFiltros,
  consultaInicial,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  TAMANOS_PAGINA,
} from './consulta-url';
import styles from './historico-carga.module.css';
import { filtrosSchema, type Carga, type ConsultaHistorico, type Filtros } from './schemas';

const opcionesProducto = [{ value: '', label: 'Todos los productos' }, ...OPCIONES_PRODUCTO];
const opcionesCorrelativo = [
  { value: '', label: 'Todos' },
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: String(n) })),
];

// Column titles as in lstHistoricoCarga.asp (CLAUDE.md §10.1); the second PPU is the delivery's.
const columnas: TableColumnsType<Carga> = [
  {
    key: 'fechaCarga',
    title: 'Fecha Carga',
    dataIndex: 'fechaCarga',
    className: styles.identificador,
  },
  { key: 'producto', title: 'Tipo Producto', dataIndex: 'productoNombre' },
  { key: 'ppu', title: 'PPU', dataIndex: 'ppu' },
  { key: 'nroOperacion', title: 'Nro.Operación', dataIndex: 'nroOperacion' },
  { key: 'nroFactura', title: 'Nro.Factura', dataIndex: 'nroFactura', align: 'right' },
  {
    key: 'correlativoCarga',
    title: 'Correlativo Carga',
    dataIndex: 'correlativoCarga',
    align: 'right',
  },
  { key: 'entregaPpu', title: 'PPU', render: (_, c) => c.entrega?.ppu ?? '' },
  { key: 'entregaNumero', title: 'Nro.Entrega', render: (_, c) => c.entrega?.numero ?? '' },
  { key: 'entregaFecha', title: 'Fecha Entrega', render: (_, c) => c.entrega?.fecha ?? '' },
];

/** Histórico de carga (lstHistoricoCarga.asp): read-only list, one year at a time, paged in SQL. */
export default function ListaHistoricoCargaPage() {
  useRegistroDigitacion('historicoCarga');
  const sesion = useSesionActiva();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const cargas = useHistoricoCarga(consulta);

  // Filters and page live in the URL, so Back returns to the same list.
  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  const ir = (siguiente: ConsultaHistorico) => {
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

  const cambiarTabla: TableProps<Carga>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      pageSize,
      page: pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  const acciones = (
    <Button icon={<SearchOutlined />} onClick={() => void buscar()}>
      Buscar (F3)
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Histórico de carga"
        ayuda={`Cargas de ${sesion.cliente?.nombre ?? 'el cliente activo'} por año, con la entrega que les corresponde.`}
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
          <CampoSelect
            control={control}
            name="ano"
            label="Año de proceso"
            options={opcionesAno()}
            searchable
            required
          />
          <CampoTexto control={control} name="ppu" label="PPU" maxLength={6} />
          <CampoTexto control={control} name="nroOperacion" label="N° operación" maxLength={15} />
          <CampoTexto control={control} name="nroFactura" label="N° factura" maxLength={18} />
          <CampoSelect
            control={control}
            name="correlativo"
            label="Correlativo carga"
            options={opcionesCorrelativo}
          />
          <CampoFecha control={control} name="desde" label="Fecha carga desde" />
          <CampoFecha control={control} name="hasta" label="Fecha carga hasta" />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {cargas.isError ? (
        <ErrorCarga error={cargas.error} onReintentar={() => void cargas.refetch()} />
      ) : (
        <Table<Carga>
          className={styles.tabla}
          rowKey="id"
          size="small"
          columns={columnas}
          dataSource={cargas.data?.items ?? []}
          loading={cargas.isFetching}
          onChange={cambiarTabla}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total: cargas.data?.total ?? 0,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (total, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${total}`,
          }}
          sticky
          scroll={{ x: 1000 }}
          locale={{
            emptyText: `No hay cargas en ${String(consulta.ano)} con los filtros indicados.`,
          }}
        />
      )}
    </>
  );
}
