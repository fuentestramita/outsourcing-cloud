import { ExportOutlined, SaveOutlined, SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useId, useMemo } from 'react';
import { useForm, type Control } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { CampoSelect, CeldaTexto, GrupoCampos, useEnterAsTab } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import { useContribuciones, useGuardarContribuciones, type FilaGuardar } from './api';
import styles from './contribuciones.module.css';
import {
  consultaInicial,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  TAMANOS_PAGINA,
} from './consulta-url';
import {
  CAMPOS,
  camposVisibles,
  filtrosSchema,
  grillaSchema,
  LARGO_CAMPO,
  OPCIONES_TIPO,
  opcionesAno,
  URL_TESORERIA,
  urlTesoreria,
  type ConsultaContribuciones,
  type Contribucion,
  type Filtros,
  type GrillaForm,
} from './schemas';

type Fila = Contribucion & { indice: number };

const revisada = (c: Contribucion) => c.revisado === 'R';
const celdaRevisado = (c: Fila) => ({ className: revisada(c) ? styles.revisado : undefined });

/** Columns with the titles of contribuciones.asp, in its order. */
function columnasDe(ano: number, desde: number, control: Control<GrillaForm>) {
  const fijas: TableColumnsType<Fila> = [
    {
      key: 'numero',
      title: '#',
      align: 'right',
      fixed: 'left',
      render: (_, fila) => desde + fila.indice + 1,
    },
    {
      key: 'id',
      title: 'ID',
      dataIndex: 'id',
      align: 'center',
      fixed: 'left',
      className: styles.identificador,
      onCell: celdaRevisado,
    },
    {
      key: 'revisado',
      title: 'Revisado',
      dataIndex: 'revisado',
      align: 'center',
      onCell: celdaRevisado,
    },
    { key: 'region', title: 'Region', dataIndex: 'region' },
    { key: 'comuna', title: 'Comuna', dataIndex: 'comuna' },
    { key: 'comunaId', title: 'Comuna ID', dataIndex: 'comunaId' },
    { key: 'cuota', title: 'Cuota', dataIndex: 'cuota' },
    { key: 'rol', title: 'Rol', dataIndex: 'rol' },
    { key: 'subRol', title: 'Sub Rol', dataIndex: 'subRol' },
    {
      key: 'tesoreria',
      // The ASP column has no title; screen readers get one.
      title: <span className={styles.soloLectores}>Consulta en la Tesorería</span>,
      render: (_, fila) => (
        <a
          href={urlTesoreria(fila)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Consultar el rol ${fila.rol}-${fila.subRol} en la Tesorería`}
        >
          Click
        </a>
      ),
    },
  ];
  const editables: TableColumnsType<Fila> = camposVisibles(ano).map((campo) => ({
    key: campo.clave,
    title: campo.titulo,
    render: (_, fila) => (
      <CeldaTexto
        control={control}
        name={`filas.${fila.indice}.${campo.clave}`}
        label={`${campo.titulo}, ID ${String(fila.id)}`}
        maxLength={LARGO_CAMPO}
        ancho={campo.clave === 'observaciones'}
      />
    ),
  }));
  return [...fijas, ...editables];
}

/** Rows whose typed values differ from what the API returned. */
function filasCambiadas(items: Contribucion[], filas: GrillaForm['filas']): FilaGuardar[] {
  return items.flatMap((item, i) => {
    const valores = filas[i];
    if (!valores || CAMPOS.every((c) => valores[c.clave] === item.campos[c.clave])) return [];
    return [{ id: item.id, ...valores }];
  });
}

/** Contribuciones (contribuciones.asp): codes typed by hand for each rol, by year and load type. */
export default function ContribucionesPage() {
  const sesion = useSesionActiva();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const onKeyDown = useEnterAsTab();
  const grillaId = useId();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const lista = useContribuciones(consulta);
  const guardar = useGuardarContribuciones();
  const puedeEditar = tienePermiso(sesion, 'contribuciones.editar');

  const items = useMemo(() => lista.data?.items ?? [], [lista.data]);
  const filas = useMemo<Fila[]>(() => items.map((item, indice) => ({ ...item, indice })), [items]);

  const filtros = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  // The grid follows the page shown: a new page (or the saved one, reloaded) resets it.
  const valoresGrilla = useMemo(() => ({ filas: items.map((item) => item.campos) }), [items]);
  const grilla = useForm<GrillaForm>({
    resolver: zodResolver(grillaSchema),
    values: valoresGrilla,
  });
  const hayCambios = grilla.formState.isDirty;

  /** Leaving the page shown loses what was typed: ask first. */
  const siNoHayCambios = (accion: () => void) => {
    if (!hayCambios) {
      accion();
      return;
    }
    modal.confirm({
      title: '¿Descartar los cambios?',
      content: 'Hay valores digitados que no se han grabado en esta página.',
      okText: 'Descartar',
      cancelText: 'Seguir editando',
      onOk: accion,
    });
  };

  const ir = (siguiente: ConsultaContribuciones) => {
    siNoHayCambios(() => {
      setParams(escribirConsulta(siguiente));
    });
  };

  const buscar = filtros.handleSubmit((valores) => {
    ir({ ...consulta, ...valores, page: 1 });
  });

  const limpiar = () => {
    const inicial = { ...consultaInicial(), pageSize: consulta.pageSize };
    siNoHayCambios(() => {
      filtros.reset(filtrosDe(inicial));
      setParams(escribirConsulta(inicial));
    });
  };

  const grabar = grilla.handleSubmit(
    (valores) => {
      const cambiadas = filasCambiadas(items, valores.filas);
      if (cambiadas.length === 0) {
        setStatus('No hay cambios para grabar');
        void message.info('No hay cambios para grabar');
        return;
      }
      guardar.mutate(cambiadas, {
        onSuccess: ({ guardadas }) => {
          const texto = guardadas === 1 ? '1 fila grabada' : `${String(guardadas)} filas grabadas`;
          setStatus(texto);
          void message.success(texto);
        },
        onError: (error) => {
          setStatus(error.message, 'error');
          void message.error(error.message);
        },
      });
    },
    () => {
      setStatus('Hay valores con más de 50 caracteres', 'error');
    },
  );

  useAtajos({
    F3: () => void buscar(),
    ...(puedeEditar ? { 'Ctrl+G': () => void grabar() } : {}),
  });

  const cambiarTabla: TableProps<Fila>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      pageSize,
      page: pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  const desde = (consulta.page - 1) * consulta.pageSize;
  const columnas = columnasDe(consulta.ano, desde, grilla.control);

  const acciones = (
    <>
      {puedeEditar && (
        <Button
          type="primary"
          htmlType="submit"
          form={grillaId}
          icon={<SaveOutlined />}
          loading={guardar.isPending}
        >
          Grabar (Ctrl+G)
        </Button>
      )}
      <Button
        icon={<ExportOutlined />}
        href={URL_TESORERIA}
        target="_blank"
        rel="noopener noreferrer"
      >
        Ingresar a TGR
      </Button>
    </>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Contribuciones"
        ayuda="Códigos de contribuciones de cada rol, digitados desde la Tesorería. Se graban las filas modificadas de la página que se muestra."
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoSelect
            control={filtros.control}
            name="ano"
            label="Año"
            options={opcionesAno()}
            required
          />
          <CampoSelect
            control={filtros.control}
            name="tipo"
            label="Tipo Carga"
            options={OPCIONES_TIPO}
            required
          />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit" icon={<SearchOutlined />}>
              Buscar (F3)
            </Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {lista.isError ? (
        <ErrorCarga error={lista.error} onReintentar={() => void lista.refetch()} />
      ) : (
        <form
          id={grillaId}
          onSubmit={(event) => void grabar(event)}
          onKeyDown={onKeyDown}
          noValidate
        >
          <Table<Fila>
            className={styles.tabla}
            rowKey="id"
            size="small"
            columns={columnas}
            dataSource={filas}
            loading={lista.isFetching}
            onChange={cambiarTabla}
            pagination={{
              current: consulta.page,
              pageSize: consulta.pageSize,
              total: lista.data?.total ?? 0,
              pageSizeOptions: TAMANOS_PAGINA,
              showSizeChanger: true,
              showTotal: (total, [inicio, fin]) => `Mostrando ${inicio}–${fin} de ${total}`,
            }}
            sticky
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'No hay contribuciones para ese año y tipo de carga.' }}
          />
        </form>
      )}
    </>
  );
}
