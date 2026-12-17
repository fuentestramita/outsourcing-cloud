import { SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { formatearRut } from '../../shared/lib/rut';
import { CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useDirecciones } from './api';
import {
  aplicarFiltros,
  consultaInicial,
  escribirConsulta,
  filtrosDe,
  hayFiltro,
  leerConsulta,
  TAMANOS_PAGINA,
} from './consulta-url';
import styles from './direcciones.module.css';
import { filtrosSchema, type ConsultaDirecciones, type Direccion, type Filtros } from './schemas';

// Column titles as in lstBuscaDireccion.asp (CLAUDE.md §10.1). "Producto" is not in the ASP.
const columnas: TableColumnsType<Direccion> = [
  {
    key: 'nroOperacion',
    title: 'Nro.Operación',
    dataIndex: 'nroOperacion',
    className: styles.identificador,
  },
  { key: 'producto', title: 'Producto', dataIndex: 'productoNombre' },
  { key: 'rut', title: 'Rut', dataIndex: 'rut', render: (rut: string) => formatearRut(rut) },
  { key: 'razonSocial', title: 'Razón Social', dataIndex: 'razonSocial' },
  { key: 'direccion', title: 'Dirección', dataIndex: 'direccion' },
  { key: 'numero', title: 'Numero', dataIndex: 'numero' },
  { key: 'complemento', title: 'Complemento', dataIndex: 'complemento' },
  { key: 'comuna', title: 'Comuna', dataIndex: 'comuna' },
  { key: 'ciudad', title: 'Ciudad', dataIndex: 'ciudad' },
  { key: 'contacto', title: 'Contacto', dataIndex: 'contacto' },
  { key: 'telefonoContacto', title: 'Teléfono Contacto', dataIndex: 'telefonoContacto' },
  { key: 'emailContacto', title: 'eMail Contacto', dataIndex: 'emailContacto' },
];

// The procedure returns distinct rows (UNION), so the whole row identifies it.
const claveFila = (d: Direccion) => JSON.stringify(d);

/** Búsqueda de direcciones (lstBuscaDireccion.asp): mailing addresses by RUT or operation number. */
export default function BusquedaDireccionesPage() {
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const direcciones = useDirecciones(consulta);

  // Filters and page live in the URL, so Back returns to the same search.
  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  const ir = (siguiente: ConsultaDirecciones) => {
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

  const cambiarTabla: TableProps<Direccion>['onChange'] = (paginacion) => {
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
        titulo="Búsqueda de direcciones"
        ayuda="Direcciones de despacho de los trámites de todos los clientes, por RUT o N° de operación."
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoTexto
            control={control}
            name="rut"
            label="RUT"
            maxLength={12}
            placeholder="12.345.678-5"
            format={formatearRut}
          />
          <CampoTexto control={control} name="nroOperacion" label="N° operación" maxLength={15} />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {direcciones.isError ? (
        <ErrorCarga error={direcciones.error} onReintentar={() => void direcciones.refetch()} />
      ) : (
        <Table<Direccion>
          className={styles.tabla}
          rowKey={claveFila}
          size="small"
          columns={columnas}
          dataSource={hayFiltro(consulta) ? (direcciones.data?.items ?? []) : []}
          loading={direcciones.isFetching}
          onChange={cambiarTabla}
          pagination={{
            current: consulta.page,
            pageSize: consulta.pageSize,
            total: hayFiltro(consulta) ? (direcciones.data?.total ?? 0) : 0,
            pageSizeOptions: TAMANOS_PAGINA,
            showSizeChanger: true,
            showTotal: (total, [desde, hasta]) => `Mostrando ${desde}–${hasta} de ${total}`,
          }}
          sticky
          scroll={{ x: 1400 }}
          locale={{
            emptyText: hayFiltro(consulta)
              ? 'No hay direcciones con los filtros indicados.'
              : 'Ingrese el RUT o el N° de operación y presione Buscar.',
          }}
        />
      )}
    </>
  );
}
