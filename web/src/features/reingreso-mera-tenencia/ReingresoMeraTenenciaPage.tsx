import {
  DeleteOutlined,
  LogoutOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Spin } from 'antd';
import { BotonesImpresos } from '../impresos/BotonesImpresos';
import { useEffect, useId } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';
import type { z } from 'zod';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { aplicarErroresApi } from '../../shared/lib/form-errors';
import { digitoVerificadorPpu } from '../../shared/lib/ppu';
import { esRutValido, formatearRut } from '../../shared/lib/rut';
import {
  CampoAreaTexto,
  CampoCasilla,
  CampoFecha,
  CampoMultiple,
  CampoPdf,
  CampoSelect,
  CampoTexto,
  FilaCampos,
  GrupoCampos,
  useEnterAsTab,
} from '../../shared/ui/form';
import { CampoLista } from '../formulario-producto/CampoLista';
import { BarraAcciones, EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import {
  NO_EXISTE,
  busquedaPpuSchema,
  opcionesAno,
  ppuSchema,
  rutaFormulario,
  useAvisosBusqueda,
} from '../formulario-producto/comun';
import {
  reingresoMeraTenenciaApi,
  useArchivosReingresoMeraTenencia,
  useBusquedaReingresoMeraTenencia,
  useCatalogosReingresoMeraTenencia,
  useEliminarReingresoMeraTenencia,
  useGuardarReingresoMeraTenencia,
} from './api';
import styles from './reingreso-mera-tenencia.module.css';
import {
  datosEditablesSchema,
  formSchema,
  type Catalogos,
  type DatosReingresoMeraTenencia,
  type ReingresoForm,
  type ReingresoFormValido,
  type ReingresoMeraTenencia,
} from './schemas';

const RUTA = '/reingreso-mera-tenencia';
const TITULO = 'Reingreso Mera Tenencia';
const CAMPOS = Object.keys(formSchema.shape) as (keyof ReingresoForm)[];
const DESDE_TRANSFERENCIA = `${NO_EXISTE}, Se rescataron los datos del vehiculo desde la Transferencia`;

/** Estados that date the anotación today (cambiaAnotacion of the ASP); any other one clears it. */
const ESTADOS_CON_ANOTACION = ['1', '3'];

const dos = (n: number) => String(n).padStart(2, '0');
function hoy(): string {
  const d = new Date();
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${String(d.getFullYear())}`;
}

const id = (n: number | null | undefined) => (n == null ? '' : String(n));
const aNumero = (v: string) => (v === '' ? null : Number(v));

function aFormulario(r: ReingresoMeraTenencia | null, ppuNueva: string): ReingresoForm {
  return {
    anoFiltro: String(r?.anoFiltro ?? new Date().getFullYear()),
    nroOperacion: r?.nroOperacion ?? '',
    ppu: r?.ppu ?? ppuNueva,
    ppuDv: r?.ppuDv ?? (ppuNueva ? digitoVerificadorPpu(ppuNueva) : ''),
    origen: r?.origen ?? '',
    rutPropietario: r?.rutPropietario ?? '',
    razonSocialPropietario: r?.razonSocialPropietario ?? '',
    tituloMeraTenenciaId: id(r?.tituloMeraTenenciaId),
    calidadMeroTenedorId: id(r?.calidadMeroTenedorId),
    rutMeroTenedor: r?.rutMeroTenedor ?? '',
    rutSolicitante: r?.rutSolicitante ?? '',
    telefonoSolicitante: r?.telefonoSolicitante ?? '',
    tipoDocumentoId: id(r?.tipoDocumentoId),
    naturalezaDocumentoId: id(r?.naturalezaDocumentoId),
    nroDocumento: r?.nroDocumento ?? '',
    fechaDocumento: r?.fechaDocumento ?? '',
    lugarDocumentoId: id(r?.lugarDocumentoId),
    notarioId: id(r?.notarioId),
    tribunal: r?.tribunal ?? '',
    anoCausa: r?.anoCausa ?? '',
    fechaIngresoRnvm: r?.fechaIngresoRnvm ?? '',
    folio: r?.folio ?? '',
    estadoId: id(r?.estadoId),
    anulaEnvioRegistro: r?.anulaEnvioRegistro ?? false,
    fechaAnotacion: r?.fechaAnotacion ?? '',
    fechaRecepcionBanco: r?.fechaRecepcionBanco ?? '',
    observaciones: r?.observaciones ?? '',
    correlativo: r?.correlativo ?? '',
    fechaDigitado: r?.fechaDigitado ?? '',
    observacionesLimbo: (r?.observacionesLimbo ?? []).map(String),
    enviarRegistro: r?.enviarRegistro ?? false,
  };
}

function aDatos(f: ReingresoFormValido): DatosReingresoMeraTenencia {
  return {
    // Drops the read-only fields: the API rejects unknown fields.
    ...datosEditablesSchema.parse(f),
    ppuDv: f.ppuDv.toUpperCase(),
    anoFiltro: Number(f.anoFiltro),
    tituloMeraTenenciaId: aNumero(f.tituloMeraTenenciaId),
    calidadMeroTenedorId: aNumero(f.calidadMeroTenedorId),
    tipoDocumentoId: aNumero(f.tipoDocumentoId),
    naturalezaDocumentoId: aNumero(f.naturalezaDocumentoId),
    lugarDocumentoId: aNumero(f.lugarDocumentoId),
    notarioId: aNumero(f.notarioId),
    estadoId: aNumero(f.estadoId),
    observacionesLimbo: f.observacionesLimbo.map(Number),
  };
}

const seleccione = { value: '', label: '-- Seleccione --' };
const opciones = (lista: { id: number; nombre: string }[], conId = false) => [
  seleccione,
  ...lista.map((o) => ({
    value: String(o.id),
    // As the ASP: Tipo and Naturaleza Documento show "id|name".
    label: conId ? `${String(o.id)}|${o.nombre}` : o.nombre,
  })),
];

type CampoRutNombre = 'rutPropietario' | 'rutMeroTenedor' | 'rutSolicitante';

/**
 * RUT field formatted while typing. An invalid RUT is only warned, as the ASP did (ValidaRut):
 * stored data have such RUTs and must still be saved.
 */
function CampoRut({
  control,
  name,
  label,
  readOnly,
}: {
  control: Control<ReingresoForm>;
  name: CampoRutNombre;
  label: string;
  readOnly: boolean;
}) {
  const valor = useWatch({ control, name });
  const invalido = valor.trim() !== '' && !esRutValido(valor);
  return (
    <CampoTexto
      control={control}
      name={name}
      label={label}
      maxLength={13}
      format={formatearRut}
      readOnly={readOnly}
      {...(invalido ? { help: 'RUT inválido' } : {})}
    />
  );
}

/**
 * Formulario Reingreso Mera Tenencia (frmReingresoMeraTenencia.asp). /reingreso-mera-tenencia is a
 * new one; ?ppu=X searches the plate in the active client and opens it. Without one, the data of
 * the Transferencia of the plate fill a new one, as in the ASP.
 */
export default function ReingresoMeraTenenciaPage() {
  useRegistroDigitacion('reingresoMeraTenencia');
  const [params] = useSearchParams();
  const buscada = ppuSchema.safeParse(params.get('ppu') ?? '');
  const ppu = buscada.success ? buscada.data : null;
  const busqueda = useBusquedaReingresoMeraTenencia(ppu);
  const catalogos = useCatalogosReingresoMeraTenencia();

  const error = catalogos.error ?? busqueda.error;
  if (error) {
    return (
      <>
        <EncabezadoPantalla titulo={TITULO} ayuda="No se pudo abrir el formulario." />
        <ErrorCarga
          error={error}
          onReintentar={() => {
            void catalogos.refetch();
            if (ppu !== null) void busqueda.refetch();
          }}
        />
      </>
    );
  }
  if (!catalogos.data || (ppu !== null && busqueda.isPending)) {
    return <Spin aria-label="Cargando" />;
  }
  return (
    <Formulario
      key={`${ppu ?? ''}-${String(busqueda.dataUpdatedAt)}`}
      reingreso={ppu === null ? null : (busqueda.data?.reingreso ?? null)}
      desdeTransferencia={busqueda.data?.desdeTransferencia ?? false}
      ppuBuscada={ppu}
      productos={busqueda.data?.productos ?? []}
      catalogos={catalogos.data}
    />
  );
}

interface FormularioProps {
  reingreso: ReingresoMeraTenencia | null;
  desdeTransferencia: boolean;
  ppuBuscada: string | null;
  productos: string[];
  catalogos: Catalogos;
}

function Formulario({
  reingreso,
  desdeTransferencia,
  ppuBuscada,
  productos,
  catalogos,
}: FormularioProps) {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const onKeyDown = useEnterAsTab();
  const formId = useId();
  // Data taken from the Transferencia are a new Reingreso MT (no id yet).
  const ppuActual = reingreso?.id == null ? null : reingreso.ppu;
  const archivos = useArchivosReingresoMeraTenencia(ppuActual);
  const guardar = useGuardarReingresoMeraTenencia(ppuActual);
  const eliminar = useEliminarReingresoMeraTenencia();

  const soloLectura = !tienePermiso(sesion, 'reingresoMeraTenencia.editar');
  const puedeIrAMeraTenencia = tienePermiso(sesion, 'meraTenencia.ver');
  const puedeEliminar =
    ppuActual !== null && tienePermiso(sesion, 'reingresoMeraTenencia.eliminar');

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    subscribe,
    formState: { isDirty },
  } = useForm<ReingresoForm, unknown, ReingresoFormValido>({
    resolver: zodResolver(formSchema),
    defaultValues: aFormulario(reingreso, reingreso ? '' : (ppuBuscada ?? '')),
  });

  // cambiaAnotacion of the ASP: choosing the Estado dates (or clears) the anotación.
  useEffect(() => {
    return subscribe({
      name: 'estadoId',
      formState: { values: true },
      callback: ({ values, type }) => {
        if (type !== 'change') return;
        const fecha = ESTADOS_CON_ANOTACION.includes(values.estadoId) ? hoy() : '';
        setValue('fechaAnotacion', fecha, { shouldDirty: true });
      },
    });
  }, [subscribe, setValue]);

  const buscarForm = useForm<z.input<typeof busquedaPpuSchema>, unknown, { ppu: string }>({
    resolver: zodResolver(busquedaPpuSchema),
    defaultValues: { ppu: ppuBuscada ?? '' },
  });

  useAvisosBusqueda({
    ppuBuscada,
    encontrado: reingreso !== null && !desdeTransferencia,
    idAbierto: reingreso?.id,
    productos,
    mensajeNoExiste: desdeTransferencia
      ? DESDE_TRANSFERENCIA
      : `${NO_EXISTE}. Puede ingresarlo como nuevo.`,
    claseNotificacion: styles.notificacion,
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

  const abrir = (ppu: string | null) => {
    void navigate(rutaFormulario(RUTA, ppu));
  };

  const buscar = buscarForm.handleSubmit(({ ppu }) => {
    conConfirmacion(() => {
      abrir(ppu);
    });
  });

  const nuevo = () => {
    conConfirmacion(() => {
      abrir(null);
    });
  };

  const salir = () => {
    conConfirmacion(() => void navigate('/'));
  };

  const irAMeraTenencia = () => {
    const ppu = ppuSchema.safeParse(getValues('ppu'));
    conConfirmacion(
      () => void navigate(rutaFormulario('/mera-tenencia', ppu.success ? ppu.data : null)),
    );
  };

  /** Fills the check digit and, in a new one, warns when the plate already has a Reingreso MT. */
  const alSalirDePatente = (valor: string) => {
    const ppu = ppuSchema.safeParse(valor);
    if (!ppu.success) return;
    const digito = digitoVerificadorPpu(ppu.data);
    if (digito) setValue('ppuDv', digito, { shouldDirty: true });
    if (ppuActual !== null || soloLectura) return;
    reingresoMeraTenenciaApi
      .buscar(ppu.data)
      .then(({ reingreso: existe, desdeTransferencia: soloTransferencia }) => {
        if (!existe || soloTransferencia) return;
        void message.warning('PPU ya Existe: se abrió el Reingreso Mera Tenencia guardado.');
        abrir(ppu.data);
      })
      .catch(() => {
        // The check only helps; saving validates it again.
      });
  };

  const onSubmit = handleSubmit(
    (formulario) => {
      guardar.mutate(aDatos(formulario), {
        onSuccess: (guardado) => {
          setStatus('Los datos fueron guardados');
          void message.success('Los datos fueron guardados');
          void navigate(rutaFormulario(RUTA, guardado.ppu), { replace: true });
        },
        onError: (e) => {
          const colocados = aplicarErroresApi(e, setError, CAMPOS);
          setStatus(
            colocados > 0 ? `${String(colocados)} error(es) de validación` : e.message,
            'error',
          );
          if (colocados === 0) void message.error(e.message);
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
    if (ppuActual === null) return;
    modal.confirm({
      title: '¿Esta seguro de eliminar la información?',
      content: `Se eliminará el Reingreso Mera Tenencia de la patente ${ppuActual}. Esta acción no se puede deshacer.`,
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () =>
        eliminar.mutateAsync(ppuActual).then(
          () => {
            setStatus('Reingreso Mera Tenencia eliminado');
            void message.success('Reingreso Mera Tenencia eliminado');
            abrir(null);
          },
          (e: unknown) => {
            const texto = e instanceof Error ? e.message : 'No se pudo eliminar';
            setStatus(texto, 'error');
            void message.error(texto);
          },
        ),
    });
  };

  useAtajos({
    ...(soloLectura ? {} : { 'Ctrl+G': () => void onSubmit() }),
    F3: () => void buscar(),
    Escape: salir,
  });

  const opcionesObservaciones = catalogos.observacionesLimbo.map((o) => ({
    value: String(o.id),
    label: o.texto,
  }));

  const editable = { readOnly: soloLectura };
  const rut = (name: CampoRutNombre, label: string) => (
    <CampoRut control={control} name={name} label={label} readOnly={soloLectura} />
  );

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
      {!soloLectura && (
        <Button icon={<PlusOutlined />} onClick={nuevo}>
          Nuevo
        </Button>
      )}
      {reingreso?.id != null && (
        <BotonesImpresos producto="reingresoMeraTenencia" maestroId={reingreso.id} />
      )}
      {puedeEliminar && (
        <Button danger icon={<DeleteOutlined />} onClick={confirmarEliminar}>
          Eliminar
        </Button>
      )}
      {puedeIrAMeraTenencia && (
        <Button icon={<SwapOutlined />} onClick={irAMeraTenencia}>
          Ir a Mera Tenencia
        </Button>
      )}
      <Button icon={<LogoutOutlined />} onClick={salir}>
        Salir (Esc)
      </Button>
    </>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo={ppuActual === null ? `Nuevo ${TITULO}` : TITULO}
        ayuda={
          soloLectura
            ? 'Solo consulta. Busque la patente para ver su Reingreso Mera Tenencia.'
            : 'Reingreso de la anotación de mera tenencia. Busque la patente para abrirlo en el cliente activo; si no tiene, se completan los datos de su Transferencia. Los campos marcados con * son obligatorios.'
        }
        acciones={acciones}
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtro">
          <CampoTexto control={buscarForm.control} name="ppu" label="PPU" maxLength={6} />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit" icon={<SearchOutlined />}>
              Buscar (F3)
            </Button>
          </div>
        </GrupoCampos>
      </form>

      <form id={formId} onSubmit={(event) => void onSubmit(event)} onKeyDown={onKeyDown} noValidate>
        <div className={styles.columnas}>
          <div>
            <GrupoCampos legend="Patente" unaColumna>
              <CampoSelect
                control={control}
                name="anoFiltro"
                label="Año Filtro"
                options={opcionesAno()}
                {...editable}
              />
              <CampoTexto
                control={control}
                name="nroOperacion"
                label="Nro.Operación"
                maxLength={15}
                {...editable}
              />
              <FilaCampos>
                <CampoTexto
                  control={control}
                  name="ppu"
                  label="Patente"
                  maxLength={6}
                  required={!soloLectura}
                  format={(v) => v.toUpperCase()}
                  onBlur={alSalirDePatente}
                  {...editable}
                />
                <CampoTexto control={control} name="ppuDv" label="DV" maxLength={1} {...editable} />
              </FilaCampos>
              <CampoTexto
                control={control}
                name="origen"
                label="Origen"
                maxLength={10}
                {...editable}
              />
            </GrupoCampos>

            <GrupoCampos legend="Datos Propietario Actual" unaColumna>
              {rut('rutPropietario', 'RUT')}
              <CampoTexto
                control={control}
                name="razonSocialPropietario"
                label="Razón Social / Nombres"
                maxLength={255}
                help="Vacío: los datos del cliente"
                {...editable}
              />
            </GrupoCampos>

            <GrupoCampos legend="Datos Mera Tenencia" unaColumna>
              <CampoLista
                lista="titulos"
                control={control}
                name="tituloMeraTenenciaId"
                label="Titulo Mera Tenencia"
                options={opciones(catalogos.titulos)}
                {...editable}
              />
              <CampoLista
                lista="calidades"
                control={control}
                name="calidadMeroTenedorId"
                label="Calidad Mero Tenedor"
                options={opciones(catalogos.calidades)}
                {...editable}
              />
              {rut('rutMeroTenedor', 'R.U.T. Mero Tenendor')}
              {rut('rutSolicitante', 'R.U.T. Solicitante')}
              <CampoTexto
                control={control}
                name="telefonoSolicitante"
                label="Teléfono Solicitante"
                maxLength={20}
                {...editable}
              />
              <CampoLista
                lista="tiposDocumento"
                control={control}
                name="tipoDocumentoId"
                label="Tipo Documento"
                options={opciones(catalogos.tiposDocumento, true)}
                searchable
                {...editable}
              />
              <CampoLista
                lista="naturalezas"
                control={control}
                name="naturalezaDocumentoId"
                label="Naturaleza Documento"
                options={opciones(catalogos.naturalezas, true)}
                {...editable}
              />
            </GrupoCampos>
          </div>

          <GrupoCampos legend="Datos tramita" unaColumna>
            <CampoTexto
              control={control}
              name="nroDocumento"
              label="Nro.Documento"
              maxLength={15}
              {...editable}
            />
            <CampoFecha
              control={control}
              name="fechaDocumento"
              label="Fecha Documento"
              {...editable}
            />
            <CampoLista
              lista="ciudades"
              control={control}
              name="lugarDocumentoId"
              label="Lugar Documento"
              options={opciones(catalogos.ciudades)}
              searchable
              {...editable}
            />
            <CampoLista
              lista="notarios"
              control={control}
              name="notarioId"
              label="Autorizante Documento"
              options={opciones(catalogos.notarios)}
              searchable
              {...editable}
            />
            <CampoTexto control={control} name="tribunal" label="Tribunal" readOnly />
            <CampoTexto control={control} name="anoCausa" label="Año Causa" readOnly />
            <CampoFecha
              control={control}
              name="fechaIngresoRnvm"
              label="Fecha Ingreso RNVM"
              {...editable}
            />
            <CampoTexto control={control} name="folio" label="Fólio" maxLength={10} {...editable} />
            <CampoSelect
              control={control}
              name="estadoId"
              label="Estado RNVM"
              options={opciones(catalogos.estados)}
              searchable
              {...editable}
            />
            <CampoCasilla
              control={control}
              name="anulaEnvioRegistro"
              label="Anula Envio Registro"
              {...editable}
            />
            <CampoTexto
              control={control}
              name="fechaAnotacion"
              label="Fecha Anotación"
              help="Se completa al elegir el Estado RNVM"
              readOnly
            />
            <CampoFecha
              control={control}
              name="fechaRecepcionBanco"
              label="Fecha Recepción Banco"
              {...editable}
            />
            <CampoAreaTexto
              control={control}
              name="observaciones"
              label="Observaciones"
              maxLength={1024}
              rows={3}
              {...editable}
            />
            <CampoPdf label="Pdf" enlace={archivos.data?.pdf} />
            <CampoTexto
              control={control}
              name="correlativo"
              label="Correlativo TXT"
              maxLength={9}
              {...editable}
            />
            <CampoTexto control={control} name="fechaDigitado" label="Fecha Digitado" readOnly />
            <CampoMultiple
              control={control}
              name="observacionesLimbo"
              label="Observaciones Limbo"
              options={opcionesObservaciones}
            />
            <CampoCasilla
              control={control}
              name="enviarRegistro"
              label="Enviar al registro"
              {...editable}
            />
          </GrupoCampos>
        </div>
      </form>

      <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
    </>
  );
}
