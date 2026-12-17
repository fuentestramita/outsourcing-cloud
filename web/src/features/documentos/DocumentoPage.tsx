import {
  DeleteOutlined,
  EnvironmentOutlined,
  PlusOutlined,
  RollbackOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Spin } from 'antd';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import NotFoundPage from '../../app/pages/NotFoundPage';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { aplicarErroresApi } from '../../shared/lib/form-errors';
import { HttpError } from '../../shared/lib/http';
import { formatearRut } from '../../shared/lib/rut';
import {
  CampoCasilla,
  CampoFecha,
  CampoPdf,
  CampoSelect,
  CampoTexto,
  FilaCampos,
  GrupoCampos,
  useEnterAsTab,
} from '../../shared/ui/form';
import { BarraAcciones, EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import {
  documentosApi,
  useArchivosDocumento,
  useDocumento,
  useEliminarDocumento,
  useGuardarDocumento,
  useObservacionesCorreo,
} from './api';
import { BloquesDespacho } from './BloquesDespacho';
import styles from './documentos.module.css';
import {
  datosEditablesSchema,
  documentoFormSchema,
  documentoSchema,
  esRutBuscable,
  type DatosDocumento,
  type Documento,
  type DocumentoForm,
} from './schemas';

const CAMPOS = Object.keys(documentoFormSchema.shape) as (keyof DocumentoForm)[];

const busquedaSchema = z.object({
  nroOperacion: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{1,15}$/, 'Solo letras, números y guion, hasta 15'),
});

/** Document found by operation that does not exist yet, passed to /documentos/nuevo. */
const estadoNuevoSchema = z.object({ documento: documentoSchema });

function aFormulario(d: Documento | null): DocumentoForm {
  return {
    origen: d?.origen ?? '',
    nroOperacion: d?.nroOperacion ?? '',
    fechaRecepcionBanco: d?.fechaRecepcionBanco ?? '',
    rutCliente: d?.rutCliente ? formatearRut(d.rutCliente) : '',
    razonSocial: d?.razonSocial ?? '',
    direccion: d?.direccion ?? '',
    numero: d?.numero ?? '',
    complemento: d?.complemento ?? '',
    comuna: d?.comuna ?? '',
    ciudad: d?.ciudad ?? '',
    contacto: d?.contacto ?? '',
    telefono: d?.telefono ?? '',
    email: d?.email ?? '',
    contratoLeasing: d?.contratoLeasing ?? false,
    cuponera: d?.cuponera ?? false,
    escrituras: d?.escrituras ?? false,
    modificacion: d?.modificacion ?? false,
    imprimirParaDespacho: d?.imprimirParaDespacho ?? false,
    chileExpress: d?.chileExpress ?? false,
    estadoEntrega: d?.estadoEntrega ?? false,
    observacionCorreoId: d?.observacionCorreoId == null ? '' : String(d.observacionCorreoId),
    claveCorreo: d?.claveCorreo ?? '',
    fechaEntregaChilexpress: d?.fechaEntregaChilexpress ?? '',
    codigoDespachoCorreo: d?.codigoDespachoCorreo ?? '',
    fechaEntrega: d?.fechaEntrega ?? '',
  };
}

function aDatos(f: DocumentoForm): DatosDocumento {
  return {
    // Drops the read-only fields: the API rejects unknown fields.
    ...datosEditablesSchema.parse(f),
    observacionCorreoId: f.observacionCorreoId === '' ? null : Number(f.observacionCorreoId),
  };
}

/** Route /documentos/nuevo (new) or /documentos/:id (view and edit). frmDocumento.asp. */
export default function DocumentoPage() {
  const { id: idParam } = useParams();
  const location = useLocation();
  const id = idParam === undefined ? null : Number(idParam);
  const valido = id === null || (Number.isInteger(id) && id > 0);
  const documento = useDocumento(valido ? id : null);

  if (!valido) return <NotFoundPage />;
  if (id === null) {
    const estado = estadoNuevoSchema.safeParse(location.state);
    return (
      <Formulario key={location.key} documento={estado.success ? estado.data.documento : null} />
    );
  }
  if (documento.isPending) return <Spin aria-label="Cargando" />;
  if (documento.isError) {
    return (
      <>
        <EncabezadoPantalla titulo="Documento" ayuda="No se pudo abrir el documento." />
        <ErrorCarga error={documento.error} onReintentar={() => void documento.refetch()} />
      </>
    );
  }
  return (
    <Formulario
      key={`${String(id)}-${String(documento.dataUpdatedAt)}`}
      documento={documento.data}
    />
  );
}

function Formulario({ documento }: { documento: Documento | null }) {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const onKeyDown = useEnterAsTab();
  const formId = useId();
  const id = documento?.id ?? null;
  const archivos = useArchivosDocumento(id);
  const guardar = useGuardarDocumento(id);
  const eliminar = useEliminarDocumento();
  const observaciones = useObservacionesCorreo();
  const [buscando, setBuscando] = useState(false);
  const [trayendoDireccion, setTrayendoDireccion] = useState(false);

  const soloLectura = !tienePermiso(sesion, 'documentos.editar');
  const puedeEliminar = id !== null && tienePermiso(sesion, 'documentos.eliminar');

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { isDirty },
  } = useForm<DocumentoForm>({
    resolver: zodResolver(documentoFormSchema),
    defaultValues: aFormulario(documento),
  });

  const busqueda = useForm<z.infer<typeof busquedaSchema>>({
    resolver: zodResolver(busquedaSchema),
    defaultValues: { nroOperacion: '' },
  });

  const conConfirmacion = (accion: () => void) => {
    if (!isDirty) {
      accion();
      return;
    }
    modal.confirm({
      title: '¿Descartar los cambios?',
      content: 'Los cambios que no guardó se perderán.',
      okText: 'Descartar',
      cancelText: 'Seguir editando',
      onOk: accion,
    });
  };

  const volver = () => {
    conConfirmacion(() => void navigate('/documentos'));
  };
  const nuevo = () => {
    conConfirmacion(() => void navigate('/documentos/nuevo'));
  };

  const buscar = busqueda.handleSubmit(({ nroOperacion }) => {
    conConfirmacion(() => {
      setBuscando(true);
      documentosApi
        .buscar(nroOperacion)
        .then((encontrado) => {
          if (encontrado.id === null) {
            setStatus('El documento no existe: se completaron los datos de despacho');
            void message.info(
              'No existe un documento con ese N° de operación. Se completaron los datos de despacho.',
            );
            void navigate('/documentos/nuevo', { state: { documento: encontrado } });
          } else {
            void navigate(`/documentos/${String(encontrado.id)}`);
          }
        })
        .catch((error: unknown) => {
          const texto =
            error instanceof HttpError && error.status === 404
              ? 'No existe un documento con ese N° de operación'
              : error instanceof Error
                ? error.message
                : 'No se pudo buscar';
          setStatus(texto, 'error');
          void message.error(texto);
        })
        .finally(() => {
          setBuscando(false);
        });
    });
  });

  const traerDireccion = () => {
    const rut = getValues('rutCliente');
    if (!esRutBuscable(rut)) {
      setError('rutCliente', { type: 'manual', message: 'Ingrese un RUT válido para buscar' });
      return;
    }
    setTrayendoDireccion(true);
    documentosApi
      .direccion(rut)
      .then((direccion) => {
        if (!direccion) {
          void message.info('No hay una dirección registrada para ese RUT.');
          return;
        }
        for (const [campo, valor] of Object.entries(direccion)) {
          setValue(campo as keyof typeof direccion, valor, { shouldDirty: true });
        }
        setStatus('Dirección completada con el último registro del RUT');
      })
      .catch((error: unknown) => {
        void message.error(error instanceof Error ? error.message : 'No se pudo buscar');
      })
      .finally(() => {
        setTrayendoDireccion(false);
      });
  };

  const onSubmit = handleSubmit(
    (formulario) => {
      guardar.mutate(aDatos(formulario), {
        onSuccess: (guardado) => {
          setStatus('Documento guardado');
          void message.success('Documento guardado');
          void navigate(`/documentos/${String(guardado.id)}`, { replace: true });
        },
        onError: (error) => {
          const colocados = aplicarErroresApi(error, setError, CAMPOS);
          setStatus(
            colocados > 0 ? `${String(colocados)} error(es) de validación` : error.message,
            'error',
          );
          if (colocados === 0) void message.error(error.message);
        },
      });
    },
    (errores) => {
      const cantidad = Object.keys(errores).length;
      setStatus(
        cantidad === 1 ? '1 error de validación' : `${String(cantidad)} errores de validación`,
        'error',
      );
    },
  );

  const confirmarEliminar = () => {
    if (id === null) return;
    modal.confirm({
      title: '¿Eliminar el documento?',
      content: `Se eliminará el documento ${documento?.nroOperacion ?? ''}. Esta acción no se puede deshacer.`,
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () =>
        eliminar.mutateAsync(id).then(
          () => {
            setStatus('Documento eliminado');
            void message.success('Documento eliminado');
            void navigate('/documentos');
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
    F3: () => void buscar(),
    Escape: volver,
  });

  const opcionesObservacion = [
    { value: '', label: 'Sin observación' },
    ...(observaciones.data ?? []).map((o) => ({ value: String(o.id), label: o.texto })),
  ];

  // Same buttons above and below the form. Guardar submits the form from either bar (form=).
  const acciones = (
    <>
      {!soloLectura && (
        <Button icon={<PlusOutlined />} onClick={nuevo}>
          Nuevo
        </Button>
      )}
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
      <Button icon={<RollbackOutlined />} onClick={volver}>
        Volver (Esc)
      </Button>
    </>
  );

  const editable = { readOnly: soloLectura };

  return (
    <>
      <EncabezadoPantalla
        titulo={id === null ? 'Nuevo documento' : 'Documento'}
        ayuda={
          soloLectura
            ? 'Solo consulta.'
            : 'Los campos marcados con * son obligatorios. El código de despacho correo se genera al guardar con "Imprimir para entrega".'
        }
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Buscar">
          <CampoTexto
            control={busqueda.control}
            name="nroOperacion"
            label="N° operación"
            maxLength={15}
          />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit" icon={<SearchOutlined />} loading={buscando}>
              Buscar (F3)
            </Button>
          </div>
        </GrupoCampos>
      </form>

      <form id={formId} onSubmit={(event) => void onSubmit(event)} onKeyDown={onKeyDown} noValidate>
        {/* Same order and grouping as frmDocumento.asp: one field under the other. */}
        <GrupoCampos legend="Documento" unaColumna>
          <CampoTexto control={control} name="origen" label="Origen" maxLength={50} {...editable} />
          <CampoTexto
            control={control}
            name="nroOperacion"
            label="N° operación"
            maxLength={12}
            required={!soloLectura}
            {...editable}
          />
          <CampoFecha
            control={control}
            name="fechaRecepcionBanco"
            label="Fecha recepción banco"
            {...editable}
          />
          <FilaCampos>
            <CampoTexto
              control={control}
              name="rutCliente"
              label="RUT cliente"
              maxLength={12}
              placeholder="12.345.678-5"
              format={formatearRut}
              {...editable}
            />
            {!soloLectura && (
              <div className={styles.botonFila}>
                <Button
                  icon={<EnvironmentOutlined />}
                  onClick={traerDireccion}
                  loading={trayendoDireccion}
                >
                  Traer dirección del RUT
                </Button>
              </div>
            )}
          </FilaCampos>
          <CampoTexto
            control={control}
            name="razonSocial"
            label="Razón social / nombre"
            maxLength={255}
            {...editable}
          />
          <FilaCampos>
            <CampoTexto
              control={control}
              name="direccion"
              label="Calle"
              maxLength={255}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="numero"
              label="Número"
              maxLength={50}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="complemento"
              label="Complemento"
              maxLength={50}
              {...editable}
            />
          </FilaCampos>
          <FilaCampos>
            <CampoTexto
              control={control}
              name="comuna"
              label="Comuna"
              maxLength={60}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="ciudad"
              label="Ciudad"
              maxLength={60}
              {...editable}
            />
          </FilaCampos>
          <CampoTexto
            control={control}
            name="contacto"
            label="Contacto"
            maxLength={128}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="telefono"
            label="Teléfono contacto"
            maxLength={60}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="email"
            label="Email contacto"
            maxLength={128}
            {...editable}
          />
          <CampoCasilla
            control={control}
            name="contratoLeasing"
            label="Contrato leasing"
            {...editable}
          />
          <CampoCasilla control={control} name="cuponera" label="Cuponera" {...editable} />
          <CampoCasilla control={control} name="escrituras" label="Escrituras" {...editable} />
          <CampoCasilla control={control} name="modificacion" label="Modificación" {...editable} />
        </GrupoCampos>

        <GrupoCampos legend="Despacho correo" unaColumna>
          <CampoCasilla
            control={control}
            name="imprimirParaDespacho"
            label="Imprimir para entrega"
            {...editable}
          />
          <CampoCasilla
            control={control}
            name="chileExpress"
            label="Excel ChilExpress"
            {...editable}
          />
          <CampoTexto
            control={control}
            name="codigoDespachoCorreo"
            label="Código despacho correo"
            readOnly
          />
          <CampoTexto
            control={control}
            name="claveCorreo"
            label="Código correo ChileExpress"
            maxLength={50}
            {...editable}
          />
          <CampoFecha
            control={control}
            name="fechaEntregaChilexpress"
            label="Fecha entrega ChileExpress"
            {...editable}
          />
          <CampoCasilla
            control={control}
            name="estadoEntrega"
            label="Estado entrega"
            texto="Entrega efectuada"
            {...editable}
          />
          <CampoTexto control={control} name="fechaEntrega" label="Fecha entrega" readOnly />
          <CampoPdf label="PDF entrega" enlace={archivos.data?.pdfEntrega} />
          <CampoPdf label="PDF ChileExpress" enlace={archivos.data?.pdfChileExpress} />
          <CampoSelect
            control={control}
            name="observacionCorreoId"
            label="Observaciones"
            options={opcionesObservacion}
            loading={observaciones.isPending}
            {...editable}
          />
        </GrupoCampos>
      </form>

      <BloquesDespacho />

      <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
    </>
  );
}
