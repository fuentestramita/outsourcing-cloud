import { SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Spin } from 'antd';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { OPCIONES_MES, opcionesAno } from '../../shared/lib/periodo';
import { CampoSelect, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useReporteGestion } from './api';
import { aplicarFiltros, escribirConsulta, filtrosDe, leerConsulta } from './consulta-url';
import { GraficoConteos } from './GraficoConteos';
import styles from './reporte-gestion.module.css';
import { filtrosSchema, PRODUCTOS_GESTION, TODOS, type Filtros } from './schemas';
import { TablaGestion } from './TablaGestion';

const todos = { value: TODOS, label: 'Todos' };
const opcionesProducto = [
  todos,
  ...Object.entries(PRODUCTOS_GESTION).map(([value, label]) => ({ value, label })),
];
// As the ASP: years first and "Todos" last; months with "Todos" first.
const opcionesAnoProceso = () => [...opcionesAno(), todos];
const opcionesMes = [todos, ...OPCIONES_MES];

/** Reporte de Gestión (lstReporteGestion.asp): monthly counts per product, table and chart. */
export default function ReporteGestionPage() {
  useRegistroDigitacion('reporteGestion');
  const sesion = useSesionActiva();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const reporte = useReporteGestion(consulta);

  // Filters live in the URL, so Back returns to the same report.
  const { control, handleSubmit } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  const buscar = handleSubmit((filtros) => {
    setParams(escribirConsulta(aplicarFiltros(filtros)));
  });

  useAtajos({ F3: () => void buscar() });

  const acciones = (
    <Button type="primary" icon={<SearchOutlined />} onClick={() => void buscar()}>
      Buscar (F3)
    </Button>
  );

  const secciones = reporte.data?.secciones ?? [];

  return (
    <>
      <EncabezadoPantalla
        titulo="Reporte de gestión"
        ayuda={`Solicitudes de ${sesion.cliente?.nombre ?? 'el cliente activo'} por mes y estado, según el año y mes de proceso.`}
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoSelect
            control={control}
            name="producto"
            label="Tipo Producto"
            options={opcionesProducto}
            required
          />
          <CampoSelect
            control={control}
            name="ano"
            label="Año Proceso"
            options={opcionesAnoProceso()}
            searchable
            required
          />
          <CampoSelect control={control} name="mes" label="Mes" options={opcionesMes} required />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
          </div>
        </GrupoCampos>
      </form>

      {reporte.isError ? (
        <ErrorCarga error={reporte.error} onReintentar={() => void reporte.refetch()} />
      ) : reporte.isPending ? (
        <Spin className={styles.vacio} description="Cargando…">
          <div />
        </Spin>
      ) : secciones.length === 0 ? (
        <p className={styles.vacio} role="status">
          No hay solicitudes para los filtros seleccionados.
        </p>
      ) : (
        secciones.map((seccion) => {
          const titulo = PRODUCTOS_GESTION[seccion.producto];
          return (
            <section key={seccion.producto} className={styles.seccion} aria-label={titulo}>
              <h2 className={styles.tituloSeccion}>{titulo}</h2>
              <div className={styles.contenido}>
                <TablaGestion seccion={seccion} />
                <GraficoConteos titulo={`${titulo}: total del período`} conteos={seccion.total} />
              </div>
            </section>
          );
        })
      )}
    </>
  );
}
