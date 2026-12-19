import {
  DeleteOutlined,
  LogoutOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Spin } from 'antd';
import { BotonesImpresos } from '../impresos/BotonesImpresos';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { z } from 'zod';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { aplicarErroresApi } from '../../shared/lib/form-errors';
import { digitoVerificadorPpu } from '../../shared/lib/ppu';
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
  type Opcion,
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
  alzamientoApi,
  useArchivosAlzamiento,
  useBusquedaAlzamiento,
  useCatalogosAlzamiento,
  useEliminarAlzamiento,
  useGuardarAlzamiento,
} from './api';
import styles from './alzamiento.module.css';
import {
  datosEditablesSchema,
  formSchema,
  type Alzamiento,
  type AlzamientoForm,
  type AlzamientoFormValido,
  type Catalogos,
  type DatosAlzamiento,
} from './schemas';

const RUTA = '/alzamiento';
const CAMPOS = Object.keys(formSchema.shape) as (keyof AlzamientoForm)[];
const DESDE_TRANSFERENCIA = `${NO_EXISTE}, Se rescataron los datos del vehiculo desde la Transferencia`;

// Amounts frmAlzamiento.asp proposes for a new Alzamiento (Notaría: the first of its list).
const TRAMITA_INICIAL = '0,15';
const ANOTACION_INICIAL = '4330';

/** "$ 4.330", as the ASP shows the Notaría and Anotación amounts (FormatNumber with 0 decimals). */
const pesos = (monto: string) =>
  `$ ${Number(monto.replace(',', '.')).toLocaleString('es-CL', { maximumFractionDigits: 0 })}`;

/**
 * Options of an amount list. A saved value outside the list (e.g. -1) is added so that saving
 * does not change it silently.
 */
function opcionesMonto(montos: string[], actual: string, etiqueta: (m: string) => string) {
  const opciones: Opcion<string>[] = montos.map((m) => ({ value: m, label: etiqueta(m) }));
  if (actual !== '' && !montos.includes(actual)) opciones.unshift({ value: actual, label: actual });
  return opciones;
}

function aFormulario(a: Alzamiento | null, ppuNueva: string, catalogos: Catalogos): AlzamientoForm {
  return {
    anoFiltro: String(a?.anoFiltro ?? new Date().getFullYear()),
    ppu: a?.ppu ?? ppuNueva,
    ppuDv: a?.ppuDv ?? (ppuNueva ? digitoVerificadorPpu(ppuNueva) : ''),
    fechaRecepcionBanco: a?.fechaRecepcionBanco ?? '',
    nroOperacion: a?.nroOperacion ?? '',
    observacionEntregaId: a?.observacionEntregaId == null ? '' : String(a.observacionEntregaId),
    material: a?.material ?? '',
    inscripcionOriginal: a?.inscripcionOriginal ?? false,
    estadoTransferencia: a?.estadoTransferencia ?? '',
    fechaIngresoRnvm: a?.fechaIngresoRnvm ?? '',
    estadoId: a?.estadoId == null ? '' : String(a.estadoId),
    comentario: a?.comentario ?? '',
    fechaSolicitudRnvm: a?.fechaSolicitudRnvm ?? '',
    chkRut: a?.chkRut ?? false,
    chkEc: a?.chkEc ?? false,
    nroSolicitudRnvm: a?.nroSolicitudRnvm ?? '',
    folio: a?.folio ?? '',
    oficina: a?.oficina ?? '',
    observacionesLimbo: (a?.observacionesLimbo ?? []).map(String),
    valorTramita: a ? a.valorTramita : TRAMITA_INICIAL,
    valorNotaria: a ? a.valorNotaria : (catalogos.montos.notaria[0] ?? ''),
    valorAnotacion: a ? a.valorAnotacion : ANOTACION_INICIAL,
    entregaAlzamiento: a?.entregaAlzamiento ?? false,
    oficinaSolicitudMt: a?.oficinaSolicitudMt ?? '',
    nroSolicitudMt: a?.nroSolicitudMt ?? '',
    fechaSolicitudMt: a?.fechaSolicitudMt ?? '',
    anotacionMeraTenencia: a?.anotacionMeraTenencia ?? false,
    anotacionProhibiciones: a?.anotacionProhibiciones ?? false,
    declaracionJurada: a?.declaracionJurada ?? false,
    mandatoSeguro: a?.mandatoSeguro ?? false,
    copiaContratoLeasing: a?.copiaContratoLeasing ?? false,
    escrituraAlzamiento: a?.escrituraAlzamiento ?? false,
    factura: a?.factura ?? false,
    actaEntregaVoluntaria: a?.actaEntregaVoluntaria ?? false,
    ordenJudicial: a?.ordenJudicial ?? false,
  };
}

function aDatos(f: AlzamientoFormValido): DatosAlzamiento {
  return {
    // Drops the read-only fields (Estado Transferencia): the API rejects unknown fields.
    ...datosEditablesSchema.parse(f),
    ppuDv: f.ppuDv.toUpperCase(),
    anoFiltro: Number(f.anoFiltro),
    observacionEntregaId: f.observacionEntregaId === '' ? null : Number(f.observacionEntregaId),
    estadoId: f.estadoId === '' ? null : Number(f.estadoId),
    observacionesLimbo: f.observacionesLimbo.map(Number),
  };
}

/**
 * Formulario Alzamiento (frmAlzamiento.asp). /alzamiento is a new one; /alzamiento?ppu=X searches
 * the plate in the active client and opens it. Without an Alzamiento, the data of the
 * Transferencia of the plate fill a new one, as in the ASP.
 */
export default function AlzamientoPage() {
  useRegistroDigitacion('alzamiento');
  const [params] = useSearchParams();
  const buscada = ppuSchema.safeParse(params.get('ppu') ?? '');
  const ppu = buscada.success ? buscada.data : null;
  const busqueda = useBusquedaAlzamiento(ppu);
  const catalogos = useCatalogosAlzamiento();

  const error = catalogos.error ?? busqueda.error;
  if (error) {
    return (
      <>
        <EncabezadoPantalla titulo="Alzamiento" ayuda="No se pudo abrir el formulario." />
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
      alzamiento={ppu === null ? null : (busqueda.data?.alzamiento ?? null)}
      desdeTransferencia={busqueda.data?.desdeTransferencia ?? false}
      ppuBuscada={ppu}
      productos={busqueda.data?.productos ?? []}
      catalogos={catalogos.data}
    />
  );
}

interface FormularioProps {
  alzamiento: Alzamiento | null;
  desdeTransferencia: boolean;
  ppuBuscada: string | null;
  productos: string[];
  catalogos: Catalogos;
}

function Formulario({
  alzamiento,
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
  // Data taken from the Transferencia are a new Alzamiento (no id yet).
  const ppuActual = alzamiento?.id == null ? null : alzamiento.ppu;
  const archivos = useArchivosAlzamiento(ppuActual);
  const guardar = useGuardarAlzamiento(ppuActual);
  const eliminar = useEliminarAlzamiento();

  const soloLectura = !tienePermiso(sesion, 'alzamiento.editar');
  const verTransferencia = tienePermiso(sesion, 'transferencia.ver');
  const puedeEliminar = ppuActual !== null && tienePermiso(sesion, 'alzamiento.eliminar');

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { isDirty },
  } = useForm<AlzamientoForm, unknown, AlzamientoFormValido>({
    resolver: zodResolver(formSchema),
    defaultValues: aFormulario(alzamiento, alzamiento ? '' : (ppuBuscada ?? ''), catalogos),
  });

  const buscarForm = useForm<z.input<typeof busquedaPpuSchema>, unknown, { ppu: string }>({
    resolver: zodResolver(busquedaPpuSchema),
    defaultValues: { ppu: ppuBuscada ?? '' },
  });

  useAvisosBusqueda({
    ppuBuscada,
    encontrado: alzamiento !== null && !desdeTransferencia,
    idAbierto: alzamiento?.id,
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

  /** Fills the check digit and, in a new one, warns when the plate already has an Alzamiento. */
  const alSalirDePatente = (valor: string) => {
    const ppu = ppuSchema.safeParse(valor);
    if (!ppu.success) return;
    const digito = digitoVerificadorPpu(ppu.data);
    if (digito) setValue('ppuDv', digito, { shouldDirty: true });
    if (ppuActual !== null || soloLectura) return;
    alzamientoApi
      .buscar(ppu.data)
      .then(({ alzamiento: existe, desdeTransferencia: soloTransferencia }) => {
        if (!existe || soloTransferencia) return;
        void message.warning('PPU ya Existe: se abrió el Alzamiento guardado.');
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
      content: `Se eliminará el Alzamiento de la patente ${ppuActual}. Esta acción no se puede deshacer.`,
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () =>
        eliminar.mutateAsync(ppuActual).then(
          () => {
            setStatus('Alzamiento eliminado');
            void message.success('Alzamiento eliminado');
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

  const opcionesEstado = [
    { value: '', label: '-- Seleccione --' },
    ...catalogos.estados.map((e) => ({ value: String(e.id), label: e.nombre })),
  ];
  const opcionesEntrega = [
    { value: '', label: '-- Seleccione --' },
    ...catalogos.observacionesEntrega.map((o) => ({ value: String(o.id), label: o.texto })),
  ];
  const opcionesObservaciones = catalogos.observacionesLimbo.map((o) => ({
    value: String(o.id),
    label: o.texto,
  }));
  const valores = getValues();
  const montos = {
    tramita: opcionesMonto(catalogos.montos.tramita, valores.valorTramita, (m) => m),
    notaria: opcionesMonto(catalogos.montos.notaria, valores.valorNotaria, pesos),
    anotacion: opcionesMonto(catalogos.montos.anotacion, valores.valorAnotacion, pesos),
  };

  const editable = { readOnly: soloLectura };
  const casilla = (name: keyof AlzamientoForm, label: string) => (
    <CampoCasilla control={control} name={name} label={label} {...editable} />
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
      {alzamiento?.id != null && (
        <BotonesImpresos producto="alzamiento" maestroId={alzamiento.id} />
      )}
      {puedeEliminar && (
        <Button danger icon={<DeleteOutlined />} onClick={confirmarEliminar}>
          Eliminar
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
        titulo={ppuActual === null ? 'Nuevo Alzamiento' : 'Alzamiento'}
        ayuda={
          soloLectura
            ? 'Solo consulta. Busque la patente para ver su Alzamiento.'
            : 'Busque la patente para abrir su Alzamiento en el cliente activo; si no tiene, se completan los datos de su Transferencia. Los campos marcados con * son obligatorios.'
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
          <GrupoCampos legend="Datos del trámite" unaColumna>
            <CampoSelect
              control={control}
              name="anoFiltro"
              label="Año Filtro"
              options={opcionesAno()}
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
            <CampoFecha
              control={control}
              name="fechaRecepcionBanco"
              label="Fecha Recepción Banco"
              {...editable}
            />
            <CampoTexto
              control={control}
              name="nroOperacion"
              label="N° Contrato / Operación"
              maxLength={15}
              {...editable}
            />
            <CampoSelect
              control={control}
              name="observacionEntregaId"
              label="Observación de entrega"
              options={opcionesEntrega}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="material"
              label="Origen"
              maxLength={128}
              {...editable}
            />
            {casilla('inscripcionOriginal', 'Inscripcion Original')}
            <FilaCampos>
              <CampoTexto
                control={control}
                name="estadoTransferencia"
                label="Estado Transferencia"
                readOnly
              />
              {/* The ASP linked the estado to frmTransferencia.asp of the plate. */}
              {alzamiento?.estadoTransferencia && verTransferencia && (
                <div className={styles.enlaceCampo}>
                  <Link to={rutaFormulario('/transferencia', alzamiento.ppu)}>
                    Ver Transferencia
                  </Link>
                </div>
              )}
            </FilaCampos>
            <CampoPdf label="Pdf" enlace={archivos.data?.pdf} />
          </GrupoCampos>

          <GrupoCampos legend="Solicitud RNVM" unaColumna>
            <CampoFecha
              control={control}
              name="fechaIngresoRnvm"
              label="Fecha Ingreso RNVM"
              {...editable}
            />
            <CampoSelect
              control={control}
              name="estadoId"
              label="Estado"
              options={opcionesEstado}
              searchable
              {...editable}
            />
            <CampoAreaTexto
              control={control}
              name="comentario"
              label="Observaciones"
              maxLength={1024}
              rows={2}
              {...editable}
            />
            <CampoFecha
              control={control}
              name="fechaSolicitudRnvm"
              label="Fecha Solicitud"
              {...editable}
            />
            {casilla('chkRut', 'RUT')}
            {casilla('chkEc', 'EC')}
            <CampoTexto
              control={control}
              name="nroSolicitudRnvm"
              label="N° Solicitud"
              maxLength={18}
              {...editable}
            />
            <CampoTexto control={control} name="folio" label="Folio" maxLength={18} {...editable} />
            <CampoTexto
              control={control}
              name="oficina"
              label="Oficina RNVM"
              maxLength={50}
              {...editable}
            />
            <CampoMultiple
              control={control}
              name="observacionesLimbo"
              label="Observaciones Limbo"
              options={opcionesObservaciones}
            />
          </GrupoCampos>
        </div>

        <div className={styles.columnas}>
          <GrupoCampos legend="Valores" unaColumna>
            <CampoLista
              lista="valorTramita"
              control={control}
              name="valorTramita"
              label="Valor Tramita"
              options={montos.tramita}
              {...editable}
            />
            <CampoLista
              lista="valorNotaria"
              control={control}
              name="valorNotaria"
              label="Valor Notaria"
              options={montos.notaria}
              {...editable}
            />
            <CampoLista
              lista="valorAnotacion"
              control={control}
              name="valorAnotacion"
              label="Valor Anotacion"
              options={montos.anotacion}
              {...editable}
            />
            {casilla('entregaAlzamiento', 'Entrega Alzamiento')}
          </GrupoCampos>

          <GrupoCampos legend="Alzamiento de Anotacion" unaColumna>
            <CampoTexto
              control={control}
              name="oficinaSolicitudMt"
              label="Oficina Solicitud MT"
              maxLength={20}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="nroSolicitudMt"
              label="N° Solicitud MT"
              maxLength={15}
              {...editable}
            />
            <CampoFecha
              control={control}
              name="fechaSolicitudMt"
              label="Fecha Solicitud MT"
              {...editable}
            />
          </GrupoCampos>
        </div>

        <div className={styles.columnas}>
          <GrupoCampos legend="Alzamiento" unaColumna>
            {casilla('anotacionMeraTenencia', 'Anotacion de Mera Tenencia')}
            {casilla('anotacionProhibiciones', 'Anotacion de Prohibiciones, Prendas y Gravamenes')}
          </GrupoCampos>

          <GrupoCampos legend="Documentos Adjuntos" unaColumna>
            {casilla('declaracionJurada', 'Declaración Jurada')}
            {casilla('mandatoSeguro', 'Mandato Compañia de Seguros')}
            {casilla('copiaContratoLeasing', 'Copia de Contrato de Leasing')}
            {casilla('escrituraAlzamiento', 'Escritura de Alzamiento')}
            {casilla('factura', 'Factura')}
            {casilla('actaEntregaVoluntaria', 'Acta de Entrega Voluntaria')}
            {casilla('ordenJudicial', 'Orden Judicial')}
          </GrupoCampos>
        </div>
      </form>

      <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
    </>
  );
}
