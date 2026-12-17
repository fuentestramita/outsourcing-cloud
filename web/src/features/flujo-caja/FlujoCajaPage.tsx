import { FileExcelOutlined, SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Spin } from 'antd';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { OPCIONES_MES, opcionesAno } from '../../shared/lib/periodo';
import { CampoSelect, CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useClientesFlujo, useExportarFlujoCaja, useGrabarUf, useReporteFlujoCaja } from './api';
import { consultaDe, escribirConsulta, filtrosDe, leerConsulta } from './consulta-url';
import { CostosAdicionales } from './CostosAdicionales';
import styles from './flujo-caja.module.css';
import { filtrosSchema, type ConsultaFlujoCaja, type Filtros } from './schemas';
import { TablaDetalleProducto } from './TablaDetalleProducto';
import { TablaResumen } from './TablaResumen';

const TODOS = { value: '', label: 'Todos' };
const opcionesMes = [TODOS, ...OPCIONES_MES];

/**
 * Flujo de caja (lstFlujoCaja.asp): services and reimbursements of every client per month, with
 * the UF of the period, and the monthly additional costs of the year. As the ASP, only profile 0
 * sees the results; everyone with access sees the costs, and only some can save them.
 */
export default function FlujoCajaPage() {
  useRegistroDigitacion('flujoCaja');
  const sesion = useSesionActiva();
  const { message } = App.useApp();
  const costosFormId = useId();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);

  const verResultados = tienePermiso(sesion, 'flujoCaja.resultados');
  const puedeEditar = tienePermiso(sesion, 'flujoCaja.editar');
  const clientes = useClientesFlujo(verResultados);
  const reporte = useReporteFlujoCaja(consulta, verResultados);
  const grabarUf = useGrabarUf();
  const exportar = useExportarFlujoCaja();

  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema(verResultados)),
    values: filtrosDe(consulta),
  });

  /** As the ASP, the typed UF is stored for the month of the filter (or for "all", -1). */
  const guardarUf = async (c: ConsultaFlujoCaja) => {
    if (!puedeEditar || c.uf === undefined) return;
    await grabarUf.mutateAsync({ mes: c.mes ?? -1, ano: c.ano, valor: c.uf });
  };

  const buscar = handleSubmit(async (filtros) => {
    const siguiente = consultaDe(filtros);
    try {
      await guardarUf(siguiente);
    } catch (error) {
      void message.error(error instanceof Error ? error.message : 'No se pudo grabar la UF');
      return;
    }
    setParams(escribirConsulta(siguiente));
  });

  const descargar = handleSubmit(async (filtros) => {
    const siguiente = consultaDe(filtros);
    try {
      await guardarUf(siguiente);
      await exportar.mutateAsync(siguiente);
    } catch (error) {
      void message.error(error instanceof Error ? error.message : 'No se pudo exportar');
    }
  });

  const limpiar = () => {
    const inicial = { ano: new Date().getFullYear() };
    reset(filtrosDe(inicial));
    setParams(escribirConsulta(inicial));
  };

  const grabarCostos = () => {
    const form = document.getElementById(costosFormId);
    if (form instanceof HTMLFormElement) form.requestSubmit();
  };

  useAtajos({
    F3: () => void buscar(),
    ...(puedeEditar ? { 'Ctrl+G': grabarCostos } : {}),
  });

  const opcionesCliente = [
    TODOS,
    ...(clientes.data?.items ?? []).map((c) => ({ value: String(c.id), label: c.nombre })),
  ];
  const datos = reporte.data;

  return (
    <>
      <EncabezadoPantalla
        titulo="Flujo de caja"
        ayuda={
          verResultados
            ? 'Servicios y reembolsos de todos los clientes por mes, con el valor UF del período, y costos adicionales del año.'
            : 'Costos adicionales mensuales del año.'
        }
        acciones={
          <Button type="primary" icon={<SearchOutlined />} onClick={() => void buscar()}>
            Buscar (F3)
          </Button>
        }
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          {verResultados && (
            <>
              <CampoSelect
                control={control}
                name="cliente"
                label="Cliente"
                options={opcionesCliente}
                loading={clientes.isLoading}
                searchable
              />
              <CampoSelect control={control} name="mes" label="Mes" options={opcionesMes} />
            </>
          )}
          <CampoSelect
            control={control}
            name="ano"
            label="Año proceso"
            options={opcionesAno()}
            searchable
            required
          />
          {(verResultados || puedeEditar) && (
            <CampoTexto
              control={control}
              name="uf"
              label="UF Periodo"
              maxLength={13}
              placeholder="37.512,45"
              help="Valor UF al último día del mes"
              required={verResultados}
            />
          )}
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
            {verResultados && (
              <span className={styles.exportar}>
                <Button
                  icon={<FileExcelOutlined />}
                  onClick={() => void descargar()}
                  loading={exportar.isPending}
                >
                  Exportar a Excel
                </Button>
              </span>
            )}
          </div>
        </GrupoCampos>
      </form>

      {verResultados &&
        (reporte.isError ? (
          <ErrorCarga error={reporte.error} onReintentar={() => void reporte.refetch()} />
        ) : datos ? (
          <Spin spinning={reporte.isFetching}>
            <TablaResumen
              titulo="Valores Servicio"
              resumen={datos.servicio}
              meses={datos.meses}
              clientes={datos.clientes}
            />
            <TablaResumen
              titulo="Valores Reembolso"
              resumen={datos.reembolso}
              meses={datos.meses}
              clientes={datos.clientes}
            />
            {datos.productos.map((tabla) => (
              <TablaDetalleProducto key={tabla.titulo} tabla={tabla} />
            ))}
          </Spin>
        ) : reporte.isFetching ? (
          <Spin className={styles.cargando} />
        ) : (
          <p className={styles.indicacion}>
            Ingrese el valor UF y presione Buscar para ver el flujo de caja.
          </p>
        ))}

      <CostosAdicionales ano={consulta.ano} formId={costosFormId} puedeEditar={puedeEditar} />
    </>
  );
}
