import {
  CopyOutlined,
  DeleteOutlined,
  LogoutOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Spin, Table, type TableColumnsType } from 'antd';
import { BotonesImpresos } from '../impresos/BotonesImpresos';
import { useId } from 'react';
import { useFieldArray, useForm, useWatch, type Control } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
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
  CeldaCasilla,
  CeldaPdf,
  CeldaTexto,
  columnaPdf,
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
  opcionesAno,
  ppuSchema,
  rutaFormulario,
  useAvisosBusqueda,
} from '../formulario-producto/comun';
import {
  meraTenenciaApi,
  useBusquedaMeraTenencia,
  useMeraTenencia,
  useCatalogosMeraTenencia,
  useArchivosContrato,
  useArchivosMeraTenencia,
  useContratoMeraTenencia,
  useCopiarAReingreso,
  useCrearContratoMeraTenencia,
  useEliminarMeraTenencia,
  useGuardarMeraTenencia,
  useNuevaMeraTenencia,
} from './api';
import styles from './mera-tenencia.module.css';
import {
  formPpuSchema,
  formSchema,
  type Catalogos,
  type CrearContrato,
  type DatosMeraTenencia,
  type MeraTenencia,
  type MeraTenenciaForm,
  type MeraTenenciaFormValido,
  type PpuContrato,
} from './schemas';

const RUTA = '/mera-tenencia';
const RUTA_REINGRESO = '/reingreso-mera-tenencia';
const TITULO = 'Mera Tenencia';
// The lists of the contract are not single fields: their API errors go to a message.
const CAMPOS = (Object.keys(formSchema.shape) as (keyof MeraTenenciaForm)[]).filter(
  (c) => c !== 'contrato' && c !== 'nuevas',
);
// The ASP says "desde la Transferencia", but the data come from the Primera Inscripción.
const DESDE_PRIMERA = `${NO_EXISTE}, Se rescataron los datos del vehiculo desde la Primera Inscripción`;
/** Empty rows to type plates under the list of the contract (the ASP showed 61). */
const FILAS_NUEVAS = 5;
const MAX_FILAS_NUEVAS = 200;

const busquedaSchema = z
  .object({
    ppu: z.union([z.literal(''), ppuSchema]),
    contrato: z.string().trim().max(15, 'Máximo 15 caracteres'),
  })
  .refine((v) => v.ppu !== '' || v.contrato !== '', {
    path: ['ppu'],
    error: 'Ingrese la PPU o el Nro.Contrato',
  });

type Busqueda =
  | { modo: 'id'; id: number }
  | { modo: 'ppu'; ppu: string }
  | { modo: 'contrato'; nro: string }
  | { modo: 'nueva' };

function leerBusqueda(params: URLSearchParams): Busqueda {
  const registro = Number(params.get('id'));
  if (Number.isInteger(registro) && registro > 0) return { modo: 'id', id: registro };
  const ppu = ppuSchema.safeParse(params.get('ppu') ?? '');
  if (ppu.success) return { modo: 'ppu', ppu: ppu.data };
  const nro = (params.get('contrato') ?? '').trim();
  if (nro !== '' && nro.length <= 15) return { modo: 'contrato', nro };
  return { modo: 'nueva' };
}

const rutaRegistro = (registro: number) => `${RUTA}?id=${String(registro)}`;
const rutaContrato = (nro: string) => `${RUTA}?contrato=${encodeURIComponent(nro)}`;

const id = (n: number | null | undefined) => (n == null ? '' : String(n));
const aNumero = (v: string) => (v === '' ? null : Number(v));

/** "$ 4.330", as the ASP shows the Notaría and Anotación amounts (FormatNumber with 0 decimals). */
const pesos = (monto: string) =>
  `$ ${Number(monto.replace(',', '.')).toLocaleString('es-CL', { maximumFractionDigits: 0 })}`;

/**
 * Options of an amount list. A saved value outside the list is added so that saving does not
 * change it silently.
 */
function opcionesMonto(montos: string[], actual: string, etiqueta: (m: string) => string) {
  const opciones: Opcion<string>[] = montos.map((m) => ({ value: m, label: etiqueta(m) }));
  if (actual !== '' && !montos.includes(actual)) opciones.unshift({ value: actual, label: actual });
  return opciones;
}

/** Not saved yet: a value outside the list becomes its first option, as the browser did. */
const enLista = (valor: string, lista: string[]) =>
  lista.includes(valor) ? valor : (lista[0] ?? '');

function aFormulario(
  m: MeraTenencia,
  ppuNueva: string,
  catalogos: Catalogos,
  ppus: PpuContrato[],
): MeraTenenciaForm {
  const guardada = m.id !== null;
  const monto = (valor: string, lista: string[]) => (guardada ? valor : enLista(valor, lista));
  const ppu = m.ppu || ppuNueva;
  return {
    anoFiltro: String(m.anoFiltro),
    nroOperacion: m.nroOperacion,
    ppu,
    ppuDv: m.ppuDv || (ppu ? digitoVerificadorPpu(ppu) : ''),
    origen: m.origen,
    estadoPrimera: m.estadoPrimera,
    nroBienes: m.nroBienes,
    nroSolicitud: m.nroSolicitud,
    nroDocumento: m.nroDocumento,
    fechaSolicitud: m.fechaSolicitud,
    chkRut: m.chkRut,
    chkEc: m.chkEc,
    fechaDocumento: m.fechaDocumento,
    rutPropietario: m.rutPropietario,
    razonSocialPropietario: m.razonSocialPropietario,
    lugarDocumentoId: id(m.lugarDocumentoId),
    notarioId: id(m.notarioId),
    tribunal: m.tribunal,
    anoCausa: m.anoCausa,
    valorTramita: monto(m.valorTramita, catalogos.montos.tramita),
    valorNotaria: monto(m.valorNotaria, catalogos.montos.notaria),
    valorAnotacion: monto(m.valorAnotacion, catalogos.montos.anotacion),
    tituloMeraTenenciaId: id(m.tituloMeraTenenciaId),
    calidadMeroTenedorId: id(m.calidadMeroTenedorId),
    razonSocialMeroTenedor: m.razonSocialMeroTenedor,
    rutMeroTenedor: m.rutMeroTenedor,
    rutSolicitante: m.rutSolicitante,
    telefonoSolicitante: m.telefonoSolicitante,
    tipoDocumentoId: id(m.tipoDocumentoId),
    naturalezaDocumentoId: id(m.naturalezaDocumentoId),
    fechaIngresoRnvm: m.fechaIngresoRnvm,
    folio: m.folio,
    estadoId: id(m.estadoId),
    anulaEnvioRegistro: m.anulaEnvioRegistro,
    fechaAnotacion: m.fechaAnotacion,
    fechaRecepcionBanco: m.fechaRecepcionBanco,
    observaciones: m.observaciones,
    correlativo: m.correlativo,
    fechaDigitado: m.fechaDigitado,
    observacionesLimbo: m.observacionesLimbo.map(String),
    enviarRegistro: m.enviarRegistro,
    contrato: ppus.map((p) => ({ asignar: false, ppu: p.ppu })),
    nuevas: Array.from({ length: ppus.length > 0 ? FILAS_NUEVAS : 0 }, () => ({ ppu: '', dv: '' })),
  };
}

/** Copy of an object without some of its fields. */
function sinCampos<T extends object, K extends keyof T>(o: T, campos: readonly K[]): Omit<T, K> {
  const fuera = new Set<PropertyKey>(campos);
  return Object.fromEntries(Object.entries(o).filter(([k]) => !fuera.has(k))) as Omit<T, K>;
}

/** Shown only: the API keeps or computes them. */
const SOLO_PANTALLA = [
  'estadoPrimera',
  'fechaIngresoRnvm',
  'fechaAnotacion',
  'fechaDigitado',
  'contrato',
  'nuevas',
] as const;

/** What the API receives: the editable fields (it rejects unknown ones), ids as numbers. */
function aDatos(f: MeraTenenciaFormValido): DatosMeraTenencia {
  const editables = sinCampos(f, SOLO_PANTALLA);
  return {
    ...editables,
    ppu: f.ppu.trim().toUpperCase(),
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

/** "Crear Mera Tenencias": the plates marked in the contract plus those typed. */
function aCrearContrato(f: MeraTenenciaFormValido, ppus: PpuContrato[]): CrearContrato {
  const datos = sinCampos(aDatos(f), ['ppu', 'ppuDv'] as const);
  const asignar = ppus.filter((p, i) => p.ppu !== '' && f.contrato[i]?.asignar).map((p) => p.ppu);
  const escritasEnContrato = ppus
    .map((p, i) => (p.ppu === '' ? (f.contrato[i]?.ppu ?? '') : ''))
    .filter((ppu) => ppu !== '')
    .map((ppu) => ({ ppu, dv: '' }));
  const nuevas = f.nuevas
    .filter((n) => n.ppu !== '')
    .map((n) => ({ ppu: n.ppu, dv: n.dv.toUpperCase() }));
  return { datos, asignar, nuevas: [...escritasEnContrato, ...nuevas] };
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

/** RUT formatted while typing. An invalid one is only warned, as the ASP did (ValidaRut). */
function CampoRut({
  control,
  name,
  label,
  readOnly,
}: {
  control: Control<MeraTenenciaForm>;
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
 * Formulario Mera Tenencia (frmMeraTenencia.asp). /mera-tenencia is a new one; ?id=N opens that
 * record (from the Listado Maestro and after saving: a plate may have several); ?ppu=X opens the
 * plate in the active client (or fills a new one from its Primera Inscripción); ?contrato=X lists
 * the plates of the contract to create their Mera Tenencias at once ("Crear Mera Tenencias").
 */
export default function MeraTenenciaPage() {
  useRegistroDigitacion('meraTenencia');
  const [params] = useSearchParams();
  const busqueda = leerBusqueda(params);
  const ppu = busqueda.modo === 'ppu' ? busqueda.ppu : null;
  const nro = busqueda.modo === 'contrato' ? busqueda.nro : null;
  const registro = busqueda.modo === 'id' ? busqueda.id : null;
  const porPpu = useBusquedaMeraTenencia(ppu);
  const porId = useMeraTenencia(registro);
  const contrato = useContratoMeraTenencia(nro);
  const nueva = useNuevaMeraTenencia(busqueda.modo === 'ppu' || busqueda.modo === 'nueva');
  const catalogos = useCatalogosMeraTenencia();

  const error = catalogos.error ?? porId.error ?? porPpu.error ?? contrato.error ?? nueva.error;
  if (error) {
    return (
      <>
        <EncabezadoPantalla titulo={TITULO} ayuda="No se pudo abrir el formulario." />
        <ErrorCarga
          error={error}
          onReintentar={() => {
            void catalogos.refetch();
            if (registro !== null) void porId.refetch();
            if (ppu !== null) void porPpu.refetch();
            if (nro !== null) void contrato.refetch();
            if (nro === null && registro === null) void nueva.refetch();
          }}
        />
      </>
    );
  }
  const base =
    busqueda.modo === 'contrato'
      ? contrato.data?.plantilla
      : busqueda.modo === 'id'
        ? porId.data
        : busqueda.modo === 'ppu'
          ? porPpu.data && (porPpu.data.meraTenencia ?? nueva.data)
          : nueva.data;
  if (!catalogos.data || !base) return <Spin aria-label="Cargando" />;

  const actualizado = Math.max(porId.dataUpdatedAt, porPpu.dataUpdatedAt, contrato.dataUpdatedAt);
  return (
    <Formulario
      key={`${busqueda.modo}-${String(registro ?? ppu ?? nro ?? '')}-${String(actualizado)}`}
      base={base}
      guardada={(ppu !== null || registro !== null) && base.id !== null}
      desdePrimera={porPpu.data?.desdePrimera ?? false}
      ppuBuscada={ppu}
      nroContrato={nro}
      ppusContrato={contrato.data?.ppus ?? []}
      productos={porPpu.data?.productos ?? []}
      catalogos={catalogos.data}
    />
  );
}

interface FormularioProps {
  base: MeraTenencia;
  guardada: boolean;
  desdePrimera: boolean;
  ppuBuscada: string | null;
  nroContrato: string | null;
  ppusContrato: PpuContrato[];
  productos: string[];
  catalogos: Catalogos;
}

function Formulario({
  base,
  guardada,
  desdePrimera,
  ppuBuscada,
  nroContrato,
  ppusContrato,
  productos,
  catalogos,
}: FormularioProps) {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const onKeyDown = useEnterAsTab();
  const formId = useId();
  const modoContrato = nroContrato !== null;
  const idActual = guardada ? base.id : null;
  const guardar = useGuardarMeraTenencia(idActual);
  const archivos = useArchivosMeraTenencia(idActual);
  const archivosContrato = useArchivosContrato(nroContrato);
  const eliminar = useEliminarMeraTenencia();
  const crearContrato = useCrearContratoMeraTenencia(nroContrato);
  const copiar = useCopiarAReingreso();

  const soloLectura = !tienePermiso(sesion, 'meraTenencia.editar');
  const puedeEliminar = idActual !== null && tienePermiso(sesion, 'meraTenencia.eliminar');
  const puedeCopiar = idActual !== null && tienePermiso(sesion, 'reingresoMeraTenencia.editar');
  const puedeIrAReingreso = !modoContrato && tienePermiso(sesion, 'reingresoMeraTenencia.ver');

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { isDirty },
  } = useForm<MeraTenenciaForm, unknown, MeraTenenciaFormValido>({
    resolver: zodResolver(modoContrato ? formSchema : formPpuSchema),
    defaultValues: aFormulario(base, guardada ? '' : (ppuBuscada ?? ''), catalogos, ppusContrato),
  });
  const nuevas = useFieldArray({ control, name: 'nuevas' });

  const buscarForm = useForm<
    z.input<typeof busquedaSchema>,
    unknown,
    z.output<typeof busquedaSchema>
  >({
    resolver: zodResolver(busquedaSchema),
    defaultValues: { ppu: ppuBuscada ?? (guardada ? base.ppu : ''), contrato: nroContrato ?? '' },
  });

  useAvisosBusqueda({
    ppuBuscada,
    encontrado: guardada,
    productos,
    mensajeNoExiste: desdePrimera ? DESDE_PRIMERA : `${NO_EXISTE}. Puede ingresarlo como nuevo.`,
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

  // As the ASP: the PPU wins over the Nro.Contrato when both are typed.
  const buscar = buscarForm.handleSubmit(({ ppu, contrato }) => {
    conConfirmacion(() => {
      if (ppu !== '') abrir(ppu);
      else void navigate(rutaContrato(contrato));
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

  const irAReingreso = () => {
    const ppu = ppuSchema.safeParse(getValues('ppu'));
    conConfirmacion(
      () => void navigate(rutaFormulario(RUTA_REINGRESO, ppu.success ? ppu.data : null)),
    );
  };

  /** Fills the check digit and, in a new one, opens the saved one when the plate has it. */
  const alSalirDePatente = (valor: string) => {
    const ppu = ppuSchema.safeParse(valor);
    if (!ppu.success) return;
    const digito = digitoVerificadorPpu(ppu.data);
    if (digito) setValue('ppuDv', digito, { shouldDirty: true });
    if (idActual !== null || soloLectura || modoContrato) return;
    meraTenenciaApi
      .buscar(ppu.data)
      .then(({ meraTenencia }) => {
        if (meraTenencia?.id == null) return;
        void message.warning('PPU ya Existe: se abrió la Mera Tenencia guardada.');
        abrir(ppu.data);
      })
      .catch(() => {
        // The check only helps; saving validates it again.
      });
  };

  /** The "?" of the ASP: the name of the Mero Tenedor from the last address of its RUT. */
  const buscarNombre = () => {
    const rut = getValues('rutMeroTenedor').trim();
    if (rut === '') return;
    meraTenenciaApi.nombrePorRut(rut).then(
      ({ nombre }) => {
        if (nombre === '') {
          void message.info('No se encontró un nombre para ese RUT');
          return;
        }
        setValue('razonSocialMeroTenedor', nombre, { shouldDirty: true });
      },
      (e: unknown) => {
        void message.error(e instanceof Error ? e.message : 'No se pudo buscar el nombre');
      },
    );
  };

  const alFallar = (e: Error) => {
    const colocados = aplicarErroresApi(e, setError, CAMPOS);
    setStatus(colocados > 0 ? `${String(colocados)} error(es) de validación` : e.message, 'error');
    if (colocados === 0) void message.error(e.message);
  };

  const guardarUna = (formulario: MeraTenenciaFormValido) => {
    guardar.mutate(aDatos(formulario), {
      onSuccess: (guardado) => {
        setStatus('Los datos fueron guardados');
        void message.success('Los datos fueron guardados');
        if (guardado.id !== null) void navigate(rutaRegistro(guardado.id), { replace: true });
      },
      onError: alFallar,
    });
  };

  const crearVarias = (formulario: MeraTenenciaFormValido) => {
    const body = aCrearContrato(formulario, ppusContrato);
    if (body.asignar.length === 0 && body.nuevas.length === 0) {
      setStatus('Marque o escriba alguna PPU', 'error');
      void message.error('Marque o escriba alguna PPU');
      return;
    }
    crearContrato.mutate(body, {
      onSuccess: ({ creadas }) => {
        const texto =
          creadas === 1
            ? 'Se creó 1 Mera Tenencia'
            : `Se crearon ${String(creadas)} Mera Tenencias`;
        setStatus(texto);
        void message.success(texto);
      },
      onError: alFallar,
    });
  };

  const onSubmit = handleSubmit(
    (formulario) => {
      if (modoContrato) crearVarias(formulario);
      else guardarUna(formulario);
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
    if (idActual === null) return;
    modal.confirm({
      title: '¿Esta seguro de eliminar la información?',
      content: `Se eliminará la Mera Tenencia de la patente ${base.ppu}. Esta acción no se puede deshacer.`,
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () =>
        eliminar.mutateAsync(idActual).then(
          () => {
            setStatus('Mera Tenencia eliminada');
            void message.success('Mera Tenencia eliminada');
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

  const confirmarCopiar = () => {
    if (idActual === null) return;
    modal.confirm({
      title: '¿Copiar a Reingreso MT?',
      content: `Se creará el Reingreso Mera Tenencia de la patente ${base.ppu} con los datos guardados de esta Mera Tenencia.`,
      okText: 'Copiar',
      cancelText: 'Cancelar',
      onOk: () =>
        copiar.mutateAsync(idActual).then(
          ({ ppu }) => {
            void message.success('Se creó el Reingreso Mera Tenencia');
            void navigate(rutaFormulario(RUTA_REINGRESO, ppu));
          },
          (e: unknown) => {
            const texto = e instanceof Error ? e.message : 'No se pudo copiar';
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
  const valores = getValues();
  const montos = {
    tramita: opcionesMonto(catalogos.montos.tramita, valores.valorTramita, (m) => m),
    notaria: opcionesMonto(catalogos.montos.notaria, valores.valorNotaria, pesos),
    anotacion: opcionesMonto(catalogos.montos.anotacion, valores.valorAnotacion, pesos),
  };

  const editable = { readOnly: soloLectura };
  const rut = (name: CampoRutNombre, label: string) => (
    <CampoRut control={control} name={name} label={label} readOnly={soloLectura} />
  );

  // Titles of the list of the contract as frmMeraTenencia.asp.
  const columnasContrato: TableColumnsType<number> = [
    { key: 'n', title: '#', width: 40, render: (_, i) => i + 1 },
    {
      key: 'ppu',
      title: 'PPU',
      render: (_, i) => {
        const p = ppusContrato[i];
        if (!p || p.ppu === '') {
          return (
            <CeldaTexto
              control={control}
              name={`contrato.${i}.ppu`}
              label={`PPU, fila ${String(i + 1)}`}
              maxLength={6}
              format={(v) => v.toUpperCase()}
            />
          );
        }
        return `${p.ppu}-${p.ppuDv}`;
      },
    },
    { key: 'ep', title: 'Estado Primera', render: (_, i) => ppusContrato[i]?.estadoPrimera },
    {
      key: 'emt',
      title: 'Estado MT',
      render: (_, i) => {
        const p = ppusContrato[i];
        if (!p?.existe) return p?.estadoMeraTenencia;
        return (
          <span className={styles.yaExiste}>
            {p.estadoMeraTenencia || 'Ya tiene Mera Tenencia'}
          </span>
        );
      },
    },
    {
      key: 'asignar',
      title: 'Asignar',
      align: 'center',
      render: (_, i) => {
        const p = ppusContrato[i];
        if (!p || p.ppu === '') return null;
        return (
          <CeldaCasilla
            control={control}
            name={`contrato.${i}.asignar`}
            label={`Asignar PPU ${p.ppu}${p.existe ? ' (ya tiene Mera Tenencia)' : ''}`}
            disabled={p.existe || soloLectura}
          />
        );
      },
    },
    {
      key: 'pdf',
      ...columnaPdf('PDF'),
      render: (_, i) => (
        <CeldaPdf enlace={archivosContrato.data?.ppus[ppusContrato[i]?.ppu ?? '']} />
      ),
    },
  ];

  const columnasNuevas: TableColumnsType<string> = [
    { key: 'n', title: '#', width: 40, render: (_, __, i) => ppusContrato.length + i + 1 },
    {
      key: 'ppu',
      title: 'PPU',
      render: (_, __, i) => (
        <CeldaTexto
          control={control}
          name={`nuevas.${i}.ppu`}
          label={`PPU, fila ${String(ppusContrato.length + i + 1)}`}
          maxLength={6}
          format={(v) => v.toUpperCase()}
        />
      ),
    },
    {
      key: 'dv',
      title: 'DV',
      render: (_, __, i) => (
        <CeldaTexto
          control={control}
          name={`nuevas.${i}.dv`}
          label={`DV, fila ${String(ppusContrato.length + i + 1)}`}
          maxLength={1}
          format={(v) => v.toUpperCase()}
        />
      ),
    },
  ];

  const botonGuardar = modoContrato ? (
    <Button
      type="primary"
      htmlType="submit"
      form={formId}
      icon={<SaveOutlined />}
      loading={crearContrato.isPending}
    >
      Crear Mera Tenencias (Ctrl+G)
    </Button>
  ) : (
    <Button
      type="primary"
      htmlType="submit"
      form={formId}
      icon={<SaveOutlined />}
      loading={guardar.isPending}
    >
      Guardar (Ctrl+G)
    </Button>
  );

  const acciones = (
    <>
      {!soloLectura && botonGuardar}
      {!soloLectura && !modoContrato && (
        <Button icon={<PlusOutlined />} onClick={nuevo}>
          Nuevo
        </Button>
      )}
      {guardada && base.id !== null && (
        <BotonesImpresos producto="meraTenencia" maestroId={base.id} />
      )}
      {puedeEliminar && (
        <Button danger icon={<DeleteOutlined />} onClick={confirmarEliminar}>
          Eliminar
        </Button>
      )}
      {puedeCopiar && (
        <Button
          icon={<CopyOutlined />}
          onClick={confirmarCopiar}
          disabled={isDirty}
          title={isDirty ? 'Guarde los cambios antes de copiar' : undefined}
          loading={copiar.isPending}
        >
          Copiar a Reingreso MT
        </Button>
      )}
      {puedeIrAReingreso && (
        <Button icon={<SwapOutlined />} onClick={irAReingreso}>
          Ir a Reingreso MT
        </Button>
      )}
      <Button icon={<LogoutOutlined />} onClick={salir}>
        Salir (Esc)
      </Button>
    </>
  );

  const ayuda = soloLectura
    ? 'Solo consulta. Busque la patente para ver su Mera Tenencia.'
    : modoContrato
      ? 'Marque las PPU del contrato o escriba otras, complete los datos comunes y presione Crear Mera Tenencias. Los campos marcados con * son obligatorios.'
      : 'Anotación de mera tenencia. Busque la patente para abrirla en el cliente activo, o el Nro.Contrato para crear las de todas sus PPU. Los campos marcados con * son obligatorios.';

  const titulo = modoContrato
    ? `${TITULO} — Contrato ${nroContrato}`
    : idActual === null
      ? `Nueva ${TITULO}`
      : TITULO;

  return (
    <>
      <EncabezadoPantalla titulo={titulo} ayuda={ayuda} acciones={acciones} />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtro">
          <CampoTexto
            control={buscarForm.control}
            name="ppu"
            label="PPU"
            maxLength={6}
            format={(v) => v.toUpperCase()}
          />
          <CampoTexto
            control={buscarForm.control}
            name="contrato"
            label="Nro.Contrato"
            maxLength={15}
          />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit" icon={<SearchOutlined />}>
              Buscar (F3)
            </Button>
          </div>
        </GrupoCampos>
      </form>

      <form id={formId} onSubmit={(event) => void onSubmit(event)} onKeyDown={onKeyDown} noValidate>
        {modoContrato && (
          <GrupoCampos legend="PPUs pertenecientes al contrato" unaColumna>
            <Table<number>
              className={styles.tabla}
              rowKey={(i) => i}
              size="small"
              columns={columnasContrato}
              dataSource={ppusContrato.map((_, i) => i)}
              pagination={false}
            />
            <Table<string>
              className={styles.tabla}
              rowKey={(fila) => fila}
              size="small"
              columns={columnasNuevas}
              dataSource={nuevas.fields.map((f) => f.id)}
              pagination={false}
            />
            {!soloLectura && (
              <div className={styles.agregar}>
                <Button
                  icon={<PlusOutlined />}
                  disabled={nuevas.fields.length >= MAX_FILAS_NUEVAS}
                  onClick={() => {
                    nuevas.append({ ppu: '', dv: '' });
                  }}
                >
                  Agregar PPU
                </Button>
              </div>
            )}
          </GrupoCampos>
        )}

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
                  required={!soloLectura && !modoContrato}
                  format={(v) => v.toUpperCase()}
                  onBlur={alSalirDePatente}
                  readOnly={soloLectura || modoContrato}
                  {...(modoContrato ? { help: 'Cada PPU de la lista del contrato' } : {})}
                />
                <CampoTexto
                  control={control}
                  name="ppuDv"
                  label="DV"
                  maxLength={1}
                  readOnly={soloLectura || modoContrato}
                />
              </FilaCampos>
              <CampoTexto
                control={control}
                name="origen"
                label="Origen"
                maxLength={10}
                {...editable}
              />
              <CampoTexto control={control} name="estadoPrimera" label="Estado Primera" readOnly />
              <CampoTexto
                control={control}
                name="nroBienes"
                label="Nro. Bienes"
                maxLength={4}
                {...editable}
              />
              <CampoTexto
                control={control}
                name="nroSolicitud"
                label="Nro.Solicitud"
                maxLength={15}
                {...editable}
              />
              <CampoTexto
                control={control}
                name="nroDocumento"
                label="Nro.Documento"
                maxLength={15}
                {...editable}
              />
              <CampoFecha
                control={control}
                name="fechaSolicitud"
                label="Fecha Solicitud"
                {...editable}
              />
              <FilaCampos>
                <CampoCasilla control={control} name="chkRut" label="RUT" {...editable} />
                <CampoCasilla control={control} name="chkEc" label="EC" {...editable} />
              </FilaCampos>
              <CampoFecha
                control={control}
                name="fechaDocumento"
                label="Fecha Documento"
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
              <CampoTexto
                control={control}
                name="tribunal"
                label="Tribunal"
                maxLength={50}
                {...editable}
              />
              <CampoTexto
                control={control}
                name="anoCausa"
                label="Año Causa"
                maxLength={4}
                {...editable}
              />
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
              <CampoTexto
                control={control}
                name="razonSocialMeroTenedor"
                label="Nombre/Razon Social Mero Tenedor"
                maxLength={255}
                {...editable}
              />
              <FilaCampos>
                {rut('rutMeroTenedor', 'R.U.T. Mero Tenendor')}
                {!soloLectura && (
                  <div className={styles.botonCampo}>
                    <Button
                      icon={<SearchOutlined />}
                      onClick={buscarNombre}
                      aria-label="Buscar el nombre del Mero Tenedor por su RUT"
                    >
                      Nombre
                    </Button>
                  </div>
                )}
              </FilaCampos>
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

          <GrupoCampos legend="Datos TRM" unaColumna>
            <CampoTexto
              control={control}
              name="fechaIngresoRnvm"
              label="Fecha Ingreso RNVM"
              readOnly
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
            <CampoTexto control={control} name="fechaAnotacion" label="Fecha Anotación" readOnly />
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
            <CampoPdf label="Pdf Contrato" enlace={archivos.data?.pdfContrato} />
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
