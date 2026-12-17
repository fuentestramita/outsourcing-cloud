import { DownloadOutlined, FileTextOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Modal, Table, Tag, type TableColumnsType } from 'antd';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import {
  useDescargarEnvio,
  useGenerarRegistro,
  usePendientesRegistro,
  useVistaPreviaRegistro,
} from './api';
import styles from './archivo-registro.module.css';
import {
  envioSchema,
  filtrosSchema,
  type Envio,
  type EnvioBuscado,
  type Filtros,
  type Pendiente,
  type VistaPrevia,
} from './schemas';

// Columns and titles as lstArchivoEnviar.asp (CLAUDE.md §10.1); "N. Docto." is the naturaleza.
const columnas: TableColumnsType<Pendiente> = [
  { key: 'n', title: '#', render: (_, __, i) => i + 1, width: 48 },
  { key: 'ppu', title: 'PPU', dataIndex: 'ppu', className: styles.identificador },
  { key: 'rut', title: 'Rut Propietario Actual', dataIndex: 'rutPropietarioActual' },
  { key: 'tmt', title: 'T.M.T.', dataIndex: 'tituloMeraTenencia' },
  { key: 'cmt', title: 'C.M.T', dataIndex: 'calidadMeraTenencia' },
  { key: 'rutMT', title: 'Rut Mero Tenedor', dataIndex: 'rutMeroTenedor' },
  { key: 'tipo', title: 'Tipo Documento', dataIndex: 'tipoDocumento' },
  { key: 'nat', title: 'N. Docto.', dataIndex: 'naturalezaDocumento' },
  { key: 'nro', title: 'Nro.Documento', dataIndex: 'nroDocumento' },
  { key: 'fecha', title: 'Fecha Documento', dataIndex: 'fechaDocumento' },
  { key: 'lugar', title: 'Lugar Docto', dataIndex: 'lugarDocumento' },
  { key: 'autorizante', title: 'Autorizante Documento', dataIndex: 'autorizanteDocumento' },
  { key: 'tribunal', title: 'Tribunal', dataIndex: 'tribunal' },
  { key: 'ano', title: 'Año Causa', dataIndex: 'anoCausa' },
  {
    key: 'enviado',
    title: 'Estado',
    render: (_, p) => (p.enviado ? <Tag color="orange">Ya enviado</Tag> : null),
  },
];

const anoActual = () => String(new Date().getFullYear());

/** The send in the URL (?correlativo=&ano=), so Back returns to the same search. */
function leerEnvio(params: URLSearchParams): EnvioBuscado | null {
  const correlativo = Number(params.get('correlativo'));
  const ano = Number(params.get('ano') ?? anoActual());
  return Number.isInteger(correlativo) && correlativo > 0 && Number.isInteger(ano)
    ? { correlativo, ano }
    : null;
}

/**
 * Genera Archivo TXT (lstArchivoEnviar.asp and ArchivoRegistro.asp): choose the Mera Tenencia and
 * the correlative, see the file and confirm. Confirming marks them as sent and downloads it.
 * Filtering by a correlative shows the Mera Tenencia of that send, to download its file again.
 */
export default function ArchivoRegistroPage() {
  useRegistroDigitacion('archivoRegistro');
  const { message } = App.useApp();
  const { setStatus } = useStatus();
  const [params, setParams] = useSearchParams();
  const envio = leerEnvio(params);
  const pendientes = usePendientesRegistro(envio);
  const vistaPrevia = useVistaPreviaRegistro();
  const generar = useGenerarRegistro();
  const descargar = useDescargarEnvio();
  // null = the ASP default: every row not sent yet is checked.
  const [elegidos, setElegidos] = useState<number[] | null>(null);
  const [previa, setPrevia] = useState<
    (VistaPrevia & { ids: number[]; correlativo: number }) | null
  >(null);

  const items = pendientes.data?.items ?? [];
  const ultimo = pendientes.data?.ultimoCorrelativo ?? 0;
  const seleccion = elegidos ?? items.filter((p) => !p.enviado).map((p) => p.id);

  const filtros = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: {
      correlativo: envio ? String(envio.correlativo) : '',
      ano: envio ? String(envio.ano) : anoActual(),
    },
  });
  const formEnvio = useForm<Envio>({
    resolver: zodResolver(envioSchema(ultimo)),
    defaultValues: { correlativo: '' },
  });

  const error = (texto: string) => {
    setStatus(texto, 'error');
    void message.error(texto);
  };

  const buscar = filtros.handleSubmit(({ correlativo, ano }) => {
    setElegidos(null);
    setParams(correlativo === '' ? {} : { correlativo, ano });
  });

  const limpiar = () => {
    setElegidos(null);
    filtros.reset({ correlativo: '', ano: anoActual() });
    setParams({});
  };

  const verArchivo = formEnvio.handleSubmit(({ correlativo }) => {
    if (seleccion.length === 0) {
      void message.warning('Seleccione los trámites a enviar en la tabla.');
      return;
    }
    const ids = seleccion;
    vistaPrevia.mutate(ids, {
      onSuccess: (datos) => {
        setPrevia({ ...datos, ids, correlativo: Number(correlativo) });
      },
      onError: (e) => {
        error(e.message);
      },
    });
  });

  const confirmar = () => {
    if (!previa) return;
    generar.mutate(
      { ids: previa.ids, correlativo: previa.correlativo },
      {
        onSuccess: () => {
          const texto = `Archivo generado con el correlativo ${String(previa.correlativo)}`;
          setStatus(texto);
          void message.success(texto);
          setPrevia(null);
          setElegidos(null);
          formEnvio.reset({ correlativo: '' });
        },
        onError: (e) => {
          error(e.message);
        },
      },
    );
  };

  const descargarEnvio = () => {
    if (!envio) return;
    descargar.mutate(envio, {
      onSuccess: () => {
        setStatus(`Archivo del correlativo ${String(envio.correlativo)} descargado`);
      },
      onError: (e) => {
        error(e.message);
      },
    });
  };

  useAtajos({
    F3: () => void buscar(),
    ...(envio ? {} : { 'Ctrl+G': () => void verArchivo() }),
  });

  const sinFilas = !pendientes.isSuccess || items.length === 0;
  const acciones = envio ? (
    <Button
      type="primary"
      icon={<DownloadOutlined />}
      onClick={descargarEnvio}
      loading={descargar.isPending}
      disabled={sinFilas}
    >
      Descargar Archivo
    </Button>
  ) : (
    <Button
      type="primary"
      icon={<FileTextOutlined />}
      onClick={() => void verArchivo()}
      loading={vistaPrevia.isPending}
      disabled={sinFilas}
    >
      Generar Archivo (Ctrl+G)
    </Button>
  );

  const vacio = envio
    ? `No hay un envío con el correlativo ${String(envio.correlativo)} en ${String(envio.ano)}.`
    : 'No hay trámites marcados para enviar a Registro.';

  return (
    <>
      <EncabezadoPantalla
        titulo="Genera Archivo TXT"
        ayuda="Mera Tenencia del cliente activo marcadas para enviar a Registro. Elija los trámites y el correlativo, revise el archivo y confírmelo: al confirmar quedan como enviados. Para ver o volver a descargar un envío, búsquelo por su correlativo. Los campos con * son obligatorios."
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoTexto
            control={filtros.control}
            name="correlativo"
            label="Correlativo Envio"
            maxLength={9}
            help="Vacío: los trámites por enviar."
          />
          <CampoTexto control={filtros.control} name="ano" label="Año" maxLength={4} />
          <div className={styles.botones}>
            <Button htmlType="submit">Buscar (F3)</Button>
            <Button onClick={limpiar}>Limpiar</Button>
          </div>
        </GrupoCampos>
      </form>

      {pendientes.isError ? (
        <ErrorCarga error={pendientes.error} onReintentar={() => void pendientes.refetch()} />
      ) : (
        <>
          {envio ? (
            <p className={styles.aviso} aria-live="polite">
              {pendientes.isSuccess
                ? `${String(items.length)} trámite(s) del envío ${String(envio.correlativo)} de ${String(envio.ano)}. Descargar el archivo no marca nada.`
                : ' '}
            </p>
          ) : (
            <form onSubmit={(event) => void verArchivo(event)} noValidate>
              <GrupoCampos legend="Envío">
                <CampoTexto
                  control={formEnvio.control}
                  name="correlativo"
                  label="Nuevo Correlativo"
                  required
                  maxLength={9}
                  help={`Debe ser mayor a ${String(ultimo)}, el último del año.`}
                />
                <p className={styles.resumen} aria-live="polite">
                  {seleccion.length} de {items.length} trámite(s) seleccionado(s)
                </p>
              </GrupoCampos>
            </form>
          )}

          <Table<Pendiente>
            className={styles.tabla}
            rowKey="id"
            size="small"
            columns={columnas}
            dataSource={items}
            loading={pendientes.isFetching}
            rowClassName={(p) => (!envio && p.enviado ? (styles.enviado ?? '') : '')}
            {...(envio
              ? {}
              : {
                  rowSelection: {
                    selectedRowKeys: seleccion,
                    onChange: (claves) => {
                      setElegidos(claves.map(Number));
                    },
                    getTitleCheckboxProps: () => ({ 'aria-label': 'Enviar todos' }),
                    getCheckboxProps: (p: Pendiente) => ({ 'aria-label': `Enviar ${p.ppu}` }),
                  },
                })}
            pagination={false}
            sticky
            scroll={{ x: 1300 }}
            locale={{ emptyText: pendientes.isSuccess ? vacio : ' ' }}
          />
        </>
      )}

      <Modal
        open={previa !== null}
        title="Vista Previa de envio a TXT"
        width={1100}
        onCancel={() => {
          setPrevia(null);
        }}
        footer={[
          <Button
            key="cancelar"
            onClick={() => {
              setPrevia(null);
            }}
          >
            Cancelar
          </Button>,
          <Button
            key="confirmar"
            type="primary"
            onClick={confirmar}
            loading={generar.isPending}
            disabled={previa?.lineas === 0}
          >
            Confirmar
          </Button>,
        ]}
      >
        <p className={styles.aviso}>
          {previa?.lineas === 0
            ? 'Ninguno de los trámites elegidos está disponible para enviar.'
            : `${String(previa?.lineas ?? 0)} línea(s), correlativo ${String(previa?.correlativo ?? '')}. Al confirmar se marcan como enviados y se descarga el archivo.`}
        </p>
        <textarea
          className={styles.previa}
          readOnly
          wrap="off"
          rows={20}
          aria-label="Contenido del archivo"
          value={previa?.texto ?? ''}
        />
      </Modal>
    </>
  );
}
