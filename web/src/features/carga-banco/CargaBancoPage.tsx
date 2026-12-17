import { UploadOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, App, Button, Table, type TableColumnsType } from 'antd';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { CampoArchivo, CampoSelect, GrupoCampos } from '../../shared/ui/form';
import { BarraAcciones, EncabezadoPantalla } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useCargarBanco, type PedidoCarga } from './api';
import styles from './carga-banco.module.css';
import { cargaSchema, opcionesProducto, type CargaForm, type Resultado } from './schemas';

type Duplicado = Resultado['duplicados']['filas'][number];
type ErrorFila = Resultado['errores'][number];

const columnasErrores: TableColumnsType<ErrorFila> = [
  { key: 'fila', title: 'Fila', dataIndex: 'fila', width: 72, className: styles.identificador },
  { key: 'mensaje', title: 'Detalle', dataIndex: 'mensaje' },
];

function columnasDuplicados(titulos: string[]): TableColumnsType<Duplicado> {
  return [
    { key: 'fila', title: 'Fila', dataIndex: 'fila', width: 64, className: styles.identificador },
    ...titulos.map((titulo, i) => ({
      key: String(i),
      title: titulo,
      render: (_: unknown, d: Duplicado) => d.valores[i] ?? '',
    })),
  ];
}

/** The message of the ASP, with the counts of this load. */
function mensaje(r: Resultado): string {
  const base =
    r.duplicados.filas.length > 0
      ? `El archivo fue cargado Correctamente, Pero Hay ${String(r.duplicados.filas.length)} Registros Duplicados`
      : 'El archivo fue cargado Correctamente';
  return r.errores.length > 0 ? `${base}. ${String(r.errores.length)} fila(s) con error.` : base;
}

/**
 * Carga de banco (carga.asp and the carga*.asp of each product): the Excel file of the bank is
 * read in memory and each row is loaded with the SP of the product. Duplicates can be loaded
 * anyway, choosing them, in the products the ASP allowed it.
 */
export default function CargaBancoPage() {
  useRegistroDigitacion('cargaBanco');
  const { message } = App.useApp();
  const { setStatus } = useStatus();
  const cargar = useCargarBanco();
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pedido, setPedido] = useState<PedidoCarga | null>(null);
  const [marcados, setMarcados] = useState<number[]>([]);

  const form = useForm<CargaForm>({
    resolver: zodResolver(cargaSchema),
    defaultValues: { archivo: null },
  });

  const enviar = (datos: PedidoCarga) => {
    setStatus('Cargando archivo…');
    cargar.mutate(datos, {
      onSuccess: (r) => {
        setResultado(r);
        setPedido({ producto: datos.producto, archivo: datos.archivo });
        setMarcados([]);
        const texto = mensaje(r);
        setStatus(texto, r.errores.length > 0 ? 'error' : 'normal');
        void message.success(texto);
      },
      onError: (e) => {
        setStatus(e.message, 'error');
        void message.error(e.message);
      },
    });
  };

  const cargarDatos = form.handleSubmit(({ producto, archivo }) => {
    if (archivo) enviar({ producto, archivo });
  });

  const cargarMarcados = () => {
    if (!pedido || marcados.length === 0) {
      void message.warning('Marque los registros duplicados que desea cargar.');
      return;
    }
    enviar({ ...pedido, forzar: marcados });
  };

  useAtajos({ 'Ctrl+G': () => void cargarDatos() });

  const acciones = (
    <Button
      type="primary"
      icon={<UploadOutlined />}
      onClick={() => void cargarDatos()}
      loading={cargar.isPending}
    >
      Cargar Datos (Ctrl+G)
    </Button>
  );

  const duplicados = resultado?.duplicados;

  return (
    <>
      <EncabezadoPantalla
        titulo="Carga de banco"
        ayuda="Elija el producto y el archivo Excel del banco (.xls o .xlsx; la primera fila son los títulos). Cada fila se carga al cliente activo. Los campos con * son obligatorios."
        acciones={acciones}
      />

      <form onSubmit={(event) => void cargarDatos(event)} noValidate>
        <GrupoCampos legend="Carga">
          <CampoSelect
            control={form.control}
            name="producto"
            label="Producto"
            options={opcionesProducto}
            required
          />
          <CampoArchivo
            control={form.control}
            name="archivo"
            label="Archivo a Cargar"
            accept=".xls,.xlsx"
            required
            help="Máximo 10 MB."
          />
        </GrupoCampos>
        <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
      </form>

      {resultado && (
        <section aria-labelledby="resultado-carga" className={styles.resultado}>
          <h2 id="resultado-carga" className={styles.subtitulo}>
            Resultado
          </h2>
          <Alert
            type={resultado.errores.length > 0 || duplicados?.filas.length ? 'warning' : 'success'}
            showIcon
            title={mensaje(resultado)}
            description={`${String(resultado.filas)} fila(s) en el archivo: ${String(resultado.cargadas)} cargada(s), ${String(duplicados?.filas.length ?? 0)} duplicada(s), ${String(resultado.omitidas)} sin datos para cargar y ${String(resultado.errores.length)} con error.`}
          />

          {resultado.errores.length > 0 && (
            <>
              <h3 className={styles.subtitulo}>Filas con error</h3>
              <Table<ErrorFila>
                className={styles.tabla}
                rowKey="fila"
                size="small"
                columns={columnasErrores}
                dataSource={resultado.errores}
                pagination={resultado.errores.length > 50 ? { pageSize: 50 } : false}
              />
            </>
          )}

          {duplicados && duplicados.filas.length > 0 && (
            <>
              <div className={styles.encabezadoTabla}>
                <h3 className={styles.subtitulo}>Registros duplicados</h3>
                {duplicados.forzable && (
                  <Button onClick={cargarMarcados} loading={cargar.isPending}>
                    Cargar Marcados
                  </Button>
                )}
              </div>
              <p className={styles.aviso}>
                {duplicados.forzable
                  ? 'Ya existían y no se cargaron. Marque los que desea cargar de todas formas.'
                  : 'Ya existían y no se cargaron.'}
              </p>
              <Table<Duplicado>
                className={styles.tabla}
                rowKey="fila"
                size="small"
                columns={columnasDuplicados(duplicados.titulos)}
                dataSource={duplicados.filas}
                {...(duplicados.forzable
                  ? {
                      rowSelection: {
                        selectedRowKeys: marcados,
                        onChange: (claves) => {
                          setMarcados(claves.map(Number));
                        },
                        getTitleCheckboxProps: () => ({ 'aria-label': 'Marcar todos' }),
                        getCheckboxProps: (d: Duplicado) => ({
                          'aria-label': `Marcar fila ${String(d.fila)}`,
                        }),
                      },
                    }
                  : {})}
                pagination={duplicados.filas.length > 50 ? { pageSize: 50 } : false}
                scroll={{ x: 'max-content' }}
              />
            </>
          )}
        </section>
      )}
    </>
  );
}
