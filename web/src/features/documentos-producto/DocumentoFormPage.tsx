import { DeleteOutlined, RollbackOutlined, SaveOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Spin } from 'antd';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import NotFoundPage from '../../app/pages/NotFoundPage';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { aplicarErroresApi } from '../../shared/lib/form-errors';
import { esCodigoProducto, OPCIONES_PRODUCTO } from '../../shared/lib/productos';
import { CampoSelect, CampoTexto, GrupoCampos, useEnterAsTab } from '../../shared/ui/form';
import { BarraAcciones, EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import type { ConfigDocumentoProducto } from './config';
import { useDocumento, useEliminarDocumento, useGuardarDocumento } from './hooks';
import { documentoFormSchema, type DocumentoProducto } from './schemas';

const CAMPOS = ['producto', 'descripcion'] as const;

// The PDF name is shown read-only: the API generates it when saving.
const formSchema = documentoFormSchema.extend({ pdf: z.string() });
type Formulario = z.infer<typeof formSchema>;

interface Props {
  config: ConfigDocumentoProducto;
}

/** Route /<recurso>/nueva (new) or /<recurso>/:id (view and edit). */
export function DocumentoFormPage({ config }: Props) {
  const { id: idParam } = useParams();
  const id = idParam === undefined ? null : Number(idParam);
  const documento = useDocumento(config.recurso, id);

  if (id !== null && (!Number.isInteger(id) || id <= 0)) return <NotFoundPage />;
  if (id === null) return <Formulario key="nueva" config={config} documento={null} />;
  if (documento.isPending) return <Spin aria-label="Cargando" />;
  if (documento.isError) {
    return (
      <>
        <EncabezadoPantalla titulo={config.tituloDetalle} ayuda={config.textos.noSeAbre} />
        <ErrorCarga error={documento.error} onReintentar={() => void documento.refetch()} />
      </>
    );
  }
  return <Formulario key={documento.data.id} config={config} documento={documento.data} />;
}

function Formulario({ config, documento }: Props & { documento: DocumentoProducto | null }) {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const onKeyDown = useEnterAsTab();
  const formId = useId();
  const guardar = useGuardarDocumento(config.recurso, documento?.id ?? null);
  const eliminar = useEliminarDocumento(config.recurso);
  const { textos } = config;

  const puedeEditar = tienePermiso(sesion, config.permisos.editar);
  const puedeEliminar = documento !== null && tienePermiso(sesion, config.permisos.eliminar);
  const soloLectura = !puedeEditar;

  const {
    control,
    handleSubmit,
    setError,
    formState: { isDirty },
  } = useForm<Formulario>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      ...(documento && esCodigoProducto(documento.producto)
        ? { producto: documento.producto }
        : {}),
      descripcion: documento?.descripcion ?? '',
      pdf: documento?.pdf ?? '',
    },
  });

  const volver = () => void navigate(`/${config.recurso}`);

  const cancelar = () => {
    if (!isDirty) {
      volver();
      return;
    }
    modal.confirm({
      title: '¿Descartar los cambios?',
      content: 'Los cambios que no guardó se perderán.',
      okText: 'Descartar',
      cancelText: 'Seguir editando',
      onOk: volver,
    });
  };

  const onSubmit = handleSubmit(
    (datos) => {
      guardar.mutate(
        { producto: datos.producto, descripcion: datos.descripcion },
        {
          onSuccess: () => {
            setStatus(textos.guardado);
            void message.success(textos.guardado);
            volver();
          },
          onError: (error) => {
            const colocados = aplicarErroresApi(error, setError, CAMPOS);
            setStatus(
              colocados > 0 ? `${colocados} error(es) de validación` : error.message,
              'error',
            );
            if (colocados === 0) void message.error(error.message);
          },
        },
      );
    },
    (errores) => {
      const cantidad = Object.keys(errores).length;
      setStatus(
        cantidad === 1 ? '1 error de validación' : `${cantidad} errores de validación`,
        'error',
      );
    },
  );

  const confirmarEliminar = () => {
    if (!documento) return;
    modal.confirm({
      title: textos.confirmarEliminar,
      content: `Se eliminará "${documento.descripcion}". Esta acción no se puede deshacer.`,
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () =>
        eliminar.mutateAsync(documento.id).then(
          () => {
            setStatus(textos.eliminado);
            void message.success(textos.eliminado);
            volver();
          },
          (error: unknown) => {
            const texto = error instanceof Error ? error.message : 'No se pudo eliminar';
            setStatus(texto, 'error');
            void message.error(texto);
          },
        ),
    });
  };

  useAtajos({
    ...(soloLectura ? {} : { 'Ctrl+G': () => void onSubmit() }),
    Escape: cancelar,
  });

  const titulo = documento ? config.tituloDetalle : config.tituloNuevo;
  const ayuda = soloLectura
    ? textos.soloLectura
    : 'Los campos marcados con * son obligatorios. El nombre del PDF se genera al guardar.';

  // Same buttons above and below the form. Guardar submits the form from either bar (form=).
  const acciones = (
    <>
      {!soloLectura && (
        <Button
          type="primary"
          htmlType="submit"
          form={formId}
          icon={<SaveOutlined />}
          loading={guardar.isPending}
        >
          Guardar (Ctrl+G)
        </Button>
      )}
      {puedeEliminar && (
        <Button danger icon={<DeleteOutlined />} onClick={confirmarEliminar}>
          Eliminar
        </Button>
      )}
      <Button icon={<RollbackOutlined />} onClick={cancelar}>
        Volver (Esc)
      </Button>
    </>
  );

  return (
    <>
      <EncabezadoPantalla titulo={titulo} ayuda={ayuda} acciones={acciones} />

      <form id={formId} onSubmit={(event) => void onSubmit(event)} onKeyDown={onKeyDown} noValidate>
        <GrupoCampos legend={config.tituloDetalle}>
          <CampoSelect
            control={control}
            name="producto"
            label="Producto"
            options={OPCIONES_PRODUCTO}
            required={!soloLectura}
            readOnly={soloLectura}
          />
          <CampoTexto
            control={control}
            name="descripcion"
            label="Descripción"
            required={!soloLectura}
            readOnly={soloLectura}
            maxLength={128}
          />
          <CampoTexto control={control} name="pdf" label="PDF" readOnly />
        </GrupoCampos>
      </form>

      <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
    </>
  );
}
