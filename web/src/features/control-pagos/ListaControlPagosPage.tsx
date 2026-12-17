import { DollarOutlined, FileExcelOutlined, SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Table, type TableProps } from 'antd';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { opcionesAno } from '../../shared/lib/periodo';
import { CampoFecha, CampoSelect, CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import {
  useAsignarCobro,
  useAsignarReembolso,
  useControlPagos,
  useExportarControlPagos,
  type ModoExcel,
} from './api';
import { AsignarCobroModal, AsignarReembolsoModal } from './AsignarPagoModal';
import { columnasDe, formatoDecimal, formatoEntero } from './columnas';
import {
  aplicarFiltros,
  consultaInicial,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  soloFiltros,
  TAMANOS_PAGINA,
} from './consulta-url';
import styles from './control-pagos.module.css';
import {
  filtrosSchema,
  PRODUCTOS_CONTROL_PAGO,
  TODOS_LOS_ANOS,
  type ConsultaControlPagos,
  type ControlPago,
  type Filtros,
} from './schemas';

const opcionesProducto = [
  { value: '', label: 'Todos los productos' },
  ...Object.entries(PRODUCTOS_CONTROL_PAGO).map(([value, label]) => ({ value, label })),
];
const opcionesAnoProceso = () => [...opcionesAno(), { value: TODOS_LOS_ANOS, label: 'Todos' }];

type Asignacion = 'reembolso' | 'cobro' | null;

/**
 * Control de pagos (lstControlPagos.asp): records of the active client with their reimbursement
 * of expenses and service charge, paged in SQL. The columns follow the product of the filter.
 */
export default function ListaControlPagosPage() {
  useRegistroDigitacion('controlPagos');
  const sesion = useSesionActiva();
  const { message } = App.useApp();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const pagos = useControlPagos(consulta);
  const exportar = useExportarControlPagos();
  const asignarReembolso = useAsignarReembolso();
  const asignarCobro = useAsignarCobro();
  const [asignacion, setAsignacion] = useState<Asignacion>(null);
  const puedeEditar = tienePermiso(sesion, 'controlPagos.editar');

  // Filters and page live in the URL, so Back returns to the same list.
  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  const ir = (siguiente: ConsultaControlPagos) => {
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

  const cambiarTabla: TableProps<ControlPago>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      pageSize,
      page: pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  const descargar = (modo: ModoExcel) => {
    exportar.mutate({ modo, consulta }, { onError: (error) => void message.error(error.message) });
  };

  const datos = pagos.data;
  const total = datos?.total ?? 0;
  const sinDatos = datos?.total === 0;
  const vista = datos?.vista ?? consulta.producto ?? 'T';
  const filtrosAplicados = soloFiltros(consulta);

  const acciones = (
    <>
      {puedeEditar && (
        <>
          <Button
            icon={<DollarOutlined />}
            onClick={() => {
              setAsignacion('reembolso');
            }}
            disabled={!datos || sinDatos}
          >
            Asignar reembolso
          </Button>
          <Button
            icon={<DollarOutlined />}
            onClick={() => {
              setAsignacion('cobro');
            }}
            disabled={!datos || sinDatos}
          >
            Asignar cobro
          </Button>
        </>
      )}
      <Button type="primary" icon={<SearchOutlined />} onClick={() => void buscar()}>
        Buscar (F3)
      </Button>
    </>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Control de pagos"
        ayuda={`Reembolso de gastos y cobro de servicios de ${sesion.cliente?.nombre ?? 'el cliente activo'}. Las columnas dependen del producto.`}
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
            options={opcionesAnoProceso()}
            searchable
            required
          />
          <CampoTexto control={control} name="ppu" label="PPU" maxLength={8} />
          <CampoTexto control={control} name="nroOperacion" label="N° operación" maxLength={15} />
          <CampoFecha control={control} name="recepcionDesde" label="Recepción desde" />
          <CampoFecha control={control} name="recepcionHasta" label="Recepción hasta" />
          <CampoTexto
            control={control}
            name="correlativoDesde"
            label="N° entrega desde"
            maxLength={5}
          />
          <CampoTexto
            control={control}
            name="correlativoHasta"
            label="N° entrega hasta"
            maxLength={5}
          />
          <CampoFecha control={control} name="entregaDesde" label="Entrega desde" />
          <CampoFecha control={control} name="entregaHasta" label="Entrega hasta" />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
            <span className={styles.exportar}>
              <Button
                icon={<FileExcelOutlined />}
                onClick={() => {
                  descargar('reembolso');
                }}
                loading={exportar.isPending && exportar.variables.modo === 'reembolso'}
                disabled={sinDatos}
              >
                Exportar reembolso
              </Button>
              <Button
                icon={<FileExcelOutlined />}
                onClick={() => {
                  descargar('cobros');
                }}
                loading={exportar.isPending && exportar.variables.modo === 'cobros'}
                disabled={sinDatos}
              >
                Exportar cobros
              </Button>
            </span>
          </div>
        </GrupoCampos>
      </form>

      {pagos.isError ? (
        <ErrorCarga error={pagos.error} onReintentar={() => void pagos.refetch()} />
      ) : (
        <>
          <dl className={styles.totales} aria-label="Totales del listado">
            <div>
              <dt>Total reembolso</dt>
              <dd>{formatoEntero(datos?.totalReembolso ?? 0)}</dd>
            </div>
            <div>
              <dt>Total servicios</dt>
              <dd>{formatoDecimal(datos?.totalServicios ?? 0)}</dd>
            </div>
          </dl>
          <Table<ControlPago>
            className={styles.tabla}
            rowKey="id"
            size="small"
            bordered
            columns={columnasDe(vista, styles.identificador)}
            dataSource={datos?.items ?? []}
            loading={pagos.isFetching}
            onChange={cambiarTabla}
            pagination={{
              current: consulta.page,
              pageSize: consulta.pageSize,
              total,
              pageSizeOptions: TAMANOS_PAGINA,
              showSizeChanger: true,
              showTotal: (n, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${n}`,
            }}
            sticky
            scroll={{ x: 2600 }}
            locale={{ emptyText: sinDatos ? 'No hay registros con los filtros indicados.' : ' ' }}
          />
        </>
      )}

      {puedeEditar && (
        <>
          <AsignarReembolsoModal
            registros={total}
            abierto={asignacion === 'reembolso'}
            onCerrar={() => {
              setAsignacion(null);
            }}
            asignar={(d) => asignarReembolso.mutateAsync({ filtros: filtrosAplicados, datos: d })}
          />
          <AsignarCobroModal
            registros={total}
            abierto={asignacion === 'cobro'}
            onCerrar={() => {
              setAsignacion(null);
            }}
            asignar={(d) => asignarCobro.mutateAsync({ filtros: filtrosAplicados, datos: d })}
          />
        </>
      )}
    </>
  );
}
