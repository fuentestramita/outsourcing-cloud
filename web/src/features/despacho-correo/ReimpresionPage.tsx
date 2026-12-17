import { PrinterOutlined, SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Table, type TableColumnsType, type TableProps } from 'antd';
import { useForm } from 'react-hook-form';
import { useHref, useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { CampoSelect, CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useReimpresion } from './api';
import {
  consultaInicial,
  escribirConsulta,
  filtrosDe,
  leerConsulta,
  TAMANOS_PAGINA,
} from './consulta-url';
import styles from './despacho-correo.module.css';
import {
  filtrosSchema,
  OPCIONES_PRODUCTO_REIMPRESION,
  opcionesAnoProceso,
  RUTA_IMPRIMIR,
  type ConsultaReimpresion,
  type DespachoReimpresion,
  type Filtros,
} from './schemas';

type Fila = DespachoReimpresion & { numero: number };

/** re-Imprimir Despacho Correo (pagPrintDespachoCorreo.asp): the active client's dispatches. */
export default function ReimpresionPage() {
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const lista = useReimpresion(consulta);
  const baseImprimir = useHref(RUTA_IMPRIMIR);

  const { control, handleSubmit, reset } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: filtrosDe(consulta),
  });

  const ir = (siguiente: ConsultaReimpresion) => {
    setParams(escribirConsulta(siguiente));
  };

  const buscar = handleSubmit((filtros) => {
    ir({ ...consulta, ...filtros, ppu: filtros.ppu.toUpperCase(), page: 1 });
  });

  const limpiar = () => {
    const inicial = { ...consultaInicial(), pageSize: consulta.pageSize };
    reset(filtrosDe(inicial));
    ir(inicial);
  };

  useAtajos({ F3: () => void buscar() });

  const imprimir = (id: number) => {
    window.open(`${baseImprimir}/${String(id)}`, '_blank', 'popup=yes');
  };

  const desde = (consulta.page - 1) * consulta.pageSize;
  const filas: Fila[] = (lista.data?.items ?? []).map((item, i) => ({
    ...item,
    numero: desde + i + 1,
  }));

  /** Column titles of pagPrintDespachoCorreo.asp (the button column has none). */
  const columnas: TableColumnsType<Fila> = [
    { key: 'numero', title: '#', dataIndex: 'numero', align: 'right' },
    { key: 'producto', title: 'Producto', dataIndex: 'producto' },
    { key: 'ppu', title: 'PPU', dataIndex: 'ppu', className: styles.identificador },
    {
      key: 'imprimir',
      title: <span className={styles.oculto}>Imprimir</span>,
      render: (_, fila) => (
        <Button
          size="small"
          icon={<PrinterOutlined />}
          onClick={() => {
            imprimir(fila.id);
          }}
          aria-label={`Imprimir el despacho de ${fila.ppu || fila.producto}`}
        >
          Imprimir
        </Button>
      ),
    },
  ];

  const cambiarTabla: TableProps<Fila>['onChange'] = (paginacion) => {
    const pageSize = paginacion.pageSize ?? consulta.pageSize;
    ir({
      ...consulta,
      pageSize,
      page: pageSize !== consulta.pageSize ? 1 : (paginacion.current ?? 1),
    });
  };

  const acciones = (
    <Button type="primary" icon={<SearchOutlined />} onClick={() => void buscar()}>
      Buscar (F3)
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Re-imprimir despacho correo"
        ayuda="Trámites del cliente activo con código de despacho. Cada hoja se abre en su propia ventana y vuelve a quedar marcada como impresa."
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoSelect
            control={control}
            name="producto"
            label="Productos"
            options={[...OPCIONES_PRODUCTO_REIMPRESION]}
          />
          <CampoSelect
            control={control}
            name="ano"
            label="Año proceso"
            options={opcionesAnoProceso()}
          />
          <CampoTexto control={control} name="ppu" label="PPU" maxLength={6} />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit">Buscar</Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {lista.isError ? (
        <ErrorCarga error={lista.error} onReintentar={() => void lista.refetch()} />
      ) : (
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
          locale={{ emptyText: 'No hay despachos con esos filtros.' }}
        />
      )}
    </>
  );
}
