import {
  DeleteOutlined,
  EditOutlined,
  FileExcelOutlined,
  SearchOutlined,
  TagsOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { opcionesAno } from '../../shared/lib/periodo';
import { OPCIONES_PRODUCTO } from '../../shared/lib/productos';
import {
  CampoCasilla,
  CampoFecha,
  CampoMultiple,
  CampoSelect,
  CampoTexto,
  CeldaPdf,
  columnaPdf,
  GrupoCampos,
} from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso, type Permiso } from '../auth/types';
import { rutaCertificadosMasivos } from '../certificados/api';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import {
  useAsignarProductos,
  useEliminarProductos,
  useEstadosProducto,
  useExportarProductos,
  useProductos,
  type Exportacion,
} from './api';
import { AsignarProductosModal } from './AsignarProductosModal';
import {
  anosAplicados,
  escribirConsulta,
  filtrosApi,
  filtrosDe,
  filtrosIniciales,
  leerConsulta,
  TAMANOS_PAGINA,
  type ConsultaProductos,
} from './consulta-url';
import styles from './productos.module.css';
import { rutaFormularioProducto } from './ruta-formulario';
import {
  DESPACHO_CORREO,
  filtrosSchema,
  TODOS,
  type Filtros,
  type FilaProducto,
  type PaginaProductos,
} from './schemas';

const opcionesProducto = [{ value: '', label: 'Todos los productos' }, ...OPCIONES_PRODUCTO];

/** As the ASP: next year down to 2008, and "Todos". */
const opcionesAnoProceso = () => {
  const siguiente = String(new Date().getFullYear() + 1);
  return [
    { value: siguiente, label: siguiente },
    ...opcionesAno(),
    { value: TODOS, label: 'Todos' },
  ];
};

const opcionesCorrelativoCarga = [
  { value: '', label: 'Todos' },
  ...['1', '2', '3', '4', '5', '6'].map((n) => ({ value: n, label: n })),
];

/** Columns sent by the API (titles exactly as the ASP, per product). */
function columnasDe(
  columnas: PaginaProductos['columnas'],
  puede: (permiso: Permiso) => boolean,
): TableColumnsType<FilaProducto> {
  return columnas.map((c, i) => ({
    key: String(i),
    title: c.titulo,
    ...(c.tipo === 'monto' ? { align: 'right' as const, className: styles.monto } : {}),
    ...(c.titulo === 'PPU' ? { className: styles.identificador } : {}),
    ...(c.tipo === 'pdf' ? columnaPdf(c.titulo) : {}),
    render: (_: unknown, fila: FilaProducto) => {
      if (c.abreFormulario) {
        const ruta = fila.celdas[i] ? rutaFormularioProducto(fila, puede) : null;
        return ruta ? <Link to={ruta}>{fila.celdas[i]}</Link> : fila.celdas[i];
      }
      if (c.tipo !== 'pdf') return fila.celdas[i];
      // A red icon when the file exists; empty when it does not.
      return <CeldaPdf enlace={fila.enlaces[String(i)]} />;
    },
  }));
}

/**
 * Listado Maestro (lstProductos.asp): records of the active client, paged in SQL. The columns
 * follow the product of the filter; "Despacho Correo" has its own list.
 */
export default function ListaProductosPage() {
  useRegistroDigitacion('productos');
  const sesion = useSesionActiva();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const productos = useProductos(consulta);
  const estados = useEstadosProducto();
  const exportar = useExportarProductos();
  const eliminar = useEliminarProductos();
  const asignar = useAsignarProductos();
  const [marcados, setMarcados] = useState<number[]>([]);
  const [asignando, setAsignando] = useState(false);
  const puedeEditar = tienePermiso(sesion, 'productos.editar');
  const puedeEliminar = tienePermiso(sesion, 'productos.eliminar');

  // Filters and page live in the URL, so Back returns to the same list.
  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(params),
  });

  const ir = (siguiente: ConsultaProductos) => {
    setMarcados([]);
    setParams(escribirConsulta(siguiente));
  };

  const buscar = handleSubmit((filtros) => {
    ir({ filtros: filtrosApi(filtros), page: 1, pageSize: consulta.pageSize });
  });

  const limpiar = () => {
    reset(filtrosIniciales());
    ir({ filtros: {}, page: 1, pageSize: consulta.pageSize });
  };

  useAtajos({ F3: () => void buscar() });

  const cambiarTabla: TableProps<FilaProducto>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      pageSize,
      page: pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  const datos = productos.data;
  const total = datos?.total ?? 0;
  const sinDatos = datos?.total === 0;
  const vista = datos?.vista ?? consulta.filtros.producto;
  const esDespacho = vista === DESPACHO_CORREO;
  const anos = anosAplicados(consulta.filtros);
  const unAno = anos.length === 1 && anos[0] !== TODOS;
  // Only the marked rows of the page on screen are deleted.
  const idsMarcados = marcados.filter((id) => datos?.items.some((r) => r.id === id));

  const descargar = (tipo: Exportacion) => {
    exportar.mutate(
      { tipo, filtros: consulta.filtros },
      { onError: (error) => void message.error(error.message) },
    );
  };

  const eliminarMarcados = () => {
    const ids = idsMarcados;
    modal.confirm({
      title: 'Eliminar registros marcados',
      content: `Se eliminarán ${String(ids.length)} registro(s) del cliente. Esta acción no se puede deshacer.`,
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: async () => {
        try {
          const { eliminados } = await eliminar.mutateAsync(ids);
          const texto = `Se eliminaron ${String(eliminados)} registro(s)`;
          setMarcados([]);
          setStatus(texto);
          void message.success(texto);
        } catch (error) {
          const texto = error instanceof Error ? error.message : 'No se pudo eliminar';
          setStatus(texto, 'error');
          void message.error(texto);
        }
      },
    });
  };

  const exportando = (tipo: Exportacion) => exportar.isPending && exportar.variables.tipo === tipo;

  const acciones = (
    <>
      {puedeEditar && !esDespacho && (
        <Button
          icon={<EditOutlined />}
          onClick={() => {
            setAsignando(true);
          }}
          disabled={!datos || sinDatos}
        >
          Asignar automáticamente
        </Button>
      )}
      {puedeEliminar && !esDespacho && (
        <Button
          danger
          icon={<DeleteOutlined />}
          onClick={eliminarMarcados}
          disabled={idsMarcados.length === 0}
        >
          Eliminar marcados{idsMarcados.length > 0 ? ` (${String(idsMarcados.length)})` : ''}
        </Button>
      )}
      <Button type="primary" icon={<SearchOutlined />} onClick={() => void buscar()}>
        Buscar (F3)
      </Button>
    </>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Listado Maestro"
        ayuda={`Registros de ${sesion.cliente?.nombre ?? 'el cliente activo'}. Las columnas dependen del producto.`}
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoSelect
            control={control}
            name="producto"
            label="Productos"
            options={opcionesProducto}
          />
          <CampoMultiple
            control={control}
            name="anos"
            label="Año proceso"
            options={opcionesAnoProceso()}
            required
          />
          <CampoCasilla control={control} name="soloAlerta" label="Solo con Alerta" />
          <CampoTexto control={control} name="ppu" label="PPU" maxLength={8} />
          <CampoTexto control={control} name="nroOperacion" label="Nro.Operación" maxLength={15} />
          <CampoCasilla control={control} name="tag" label="TAG" />
          <CampoFecha control={control} name="digitacionDesde" label="Digitación desde" />
          <CampoFecha control={control} name="digitacionHasta" label="Digitación hasta" />
          <CampoFecha control={control} name="recepcionDesde" label="Recepción Bco desde" />
          <CampoFecha control={control} name="recepcionHasta" label="Recepción Bco hasta" />
          <CampoFecha control={control} name="ingresoRnvmDesde" label="Ingreso RNVM desde" />
          <CampoFecha control={control} name="ingresoRnvmHasta" label="Ingreso RNVM hasta" />
          <CampoFecha control={control} name="cargaBancoDesde" label="Carga Banco desde" />
          <CampoFecha control={control} name="cargaBancoHasta" label="Carga Banco hasta" />
          <CampoTexto
            control={control}
            name="correlativoDesde"
            label="Correlativo desde"
            maxLength={5}
            help="Correlativo Entrega/TXT"
          />
          <CampoTexto
            control={control}
            name="correlativoHasta"
            label="Correlativo hasta"
            maxLength={5}
          />
          <CampoTexto control={control} name="rut" label="RUT Cliente" maxLength={12} />
          <CampoSelect
            control={control}
            name="correlativoCarga"
            label="Correlativo Carga"
            options={opcionesCorrelativoCarga}
          />
          <CampoTexto control={control} name="nroDocumento" label="Nro Documento" maxLength={10} />
          <CampoMultiple
            control={control}
            name="estados"
            label="Estado RNVM"
            options={estados.data ?? []}
            loading={estados.isLoading}
            help="Vacío = todos"
          />
          <CampoTexto control={control} name="origen" label="Origen" maxLength={50} />
          <CampoTexto control={control} name="sla" label="SLA" maxLength={10} />
          <CampoCasilla control={control} name="solicitaDespacho" label="Solicita Despacho" />
          <CampoCasilla control={control} name="chkRut" label="RUT" />
          <CampoCasilla control={control} name="chkEc" label="EC" />
          <CampoCasilla control={control} name="chkF88" label="F88" />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
            <span className={styles.exportar}>
              <Button
                icon={<FileExcelOutlined />}
                onClick={() => {
                  descargar('excel');
                }}
                loading={exportando('excel')}
                disabled={sinDatos}
              >
                Exportar a Excel
              </Button>
              {consulta.filtros.origen && !esDespacho && (
                <Button
                  icon={<FileExcelOutlined />}
                  onClick={() => {
                    descargar('prett');
                  }}
                  loading={exportando('prett')}
                  disabled={sinDatos}
                >
                  Exportar PRETT a Excel
                </Button>
              )}
              <Button
                icon={<TagsOutlined />}
                onClick={() => {
                  descargar('etiquetas');
                }}
                loading={exportando('etiquetas')}
                disabled={!unAno}
                title={unAno ? undefined : 'Las etiquetas requieren un solo año de proceso'}
              >
                Etiquetas
              </Button>
              <Button
                icon={<PrinterOutlined />}
                onClick={() =>
                  window.open(
                    rutaCertificadosMasivos(consulta.filtros),
                    '_blank',
                    'popup=yes,width=840,height=700',
                  )
                }
                disabled={sinDatos}
                title="Certificados Leasing y Copec de los primeros 120 registros del filtro (se abre en otra ventana)"
              >
                Certificados Masivos
              </Button>
            </span>
          </div>
        </GrupoCampos>
      </form>

      {productos.isError ? (
        <ErrorCarga error={productos.error} onReintentar={() => void productos.refetch()} />
      ) : (
        <Table<FilaProducto>
          className={styles.tabla}
          rowKey="id"
          size="small"
          bordered
          columns={columnasDe(datos?.columnas ?? [], (permiso) => tienePermiso(sesion, permiso))}
          dataSource={datos?.items ?? []}
          loading={productos.isFetching}
          onChange={cambiarTabla}
          {...(puedeEliminar && !esDespacho
            ? {
                rowSelection: {
                  selectedRowKeys: idsMarcados,
                  onChange: (keys) => {
                    setMarcados(keys.map(Number));
                  },
                  getCheckboxProps: (fila: FilaProducto) => ({
                    'aria-label': `Marcar registro ${String(fila.id)}`,
                  }),
                },
              }
            : {})}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (n, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${n}`,
          }}
          sticky
          scroll={{ x: Math.max(1200, (datos?.columnas.length ?? 0) * 130) }}
          locale={{ emptyText: sinDatos ? 'No hay registros con los filtros indicados.' : ' ' }}
        />
      )}

      {puedeEditar && !esDespacho && (
        <AsignarProductosModal
          registros={total}
          producto={consulta.filtros.producto}
          estados={estados.data ?? []}
          abierto={asignando}
          onCerrar={() => {
            setAsignando(false);
          }}
          asignar={(d) => asignar.mutateAsync({ filtros: consulta.filtros, datos: d })}
        />
      )}
    </>
  );
}
