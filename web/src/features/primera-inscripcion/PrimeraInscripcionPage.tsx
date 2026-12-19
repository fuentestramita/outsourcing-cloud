import {
  DeleteOutlined,
  LogoutOutlined,
  PlusOutlined,
  QuestionOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, App, Button, Spin } from 'antd';
import { useEffect, useId } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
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
  CampoPdf,
  CampoSelect,
  CampoTexto,
  FilaCampos,
  GrupoCampos,
  type Opcion,
  useEnterAsTab,
} from '../../shared/ui/form';
import { CampoLista, type Lista } from '../formulario-producto/CampoLista';
import { BotonesCertificados } from '../certificados/BotonesCertificados';
import { BotonesImpresos } from '../impresos/BotonesImpresos';
import { BarraAcciones, EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { NO_EXISTE, opcionesAno, ppuSchema, useAvisosBusqueda } from '../formulario-producto/comun';
import {
  primeraInscripcionApi,
  useArchivosPrimeraInscripcion,
  useBusquedaPrimeraInscripcion,
  useCatalogosPrimeraInscripcion,
  useEliminarPrimeraInscripcion,
  useGuardarPrimeraInscripcion,
  useModelos,
  useNuevaPrimeraInscripcion,
  usePrimeraInscripcion,
  type FiltroBusqueda,
} from './api';
import styles from './primera-inscripcion.module.css';
import {
  DESPACHO_SOLO_PANTALLA,
  LISTAS_ID,
  SOLO_PANTALLA,
  formSchema,
  type Catalogos,
  type DatosPrimeraInscripcion,
  type Ficha,
  type PrimeraInscripcion,
  type PrimeraInscripcionForm,
  type PrimeraInscripcionFormValido,
} from './schemas';

const RUTA = '/primera-inscripcion';
const TITULO = 'Primera Inscripción';
const CAMPOS = Object.keys(formSchema.shape) as (keyof PrimeraInscripcionForm)[];
const VARIAS = 'Debe ingresar el rut del cliente para buscar';
const AVISO_F88 = 'Debe generar el formulario 88';
/** toggleTAG of the ASP: checking TAG chooses this Servicio TAG amount. */
const SERVICIO_TAG_CON_TAG = '0,15';
const LEGENDS_DESPACHO = [
  'DESPACHO 1 PLACAS',
  'DESPACHO 2 PADRÓN, CERTIFICADO L/C',
  'DESPACHO 3 TAG',
];

const filtroSchema = z
  .object({
    ppu: z.union([z.literal(''), ppuSchema]),
    factura: z
      .string()
      .trim()
      .regex(/^\d{0,18}$/, 'Solo números'),
    rutFactura: z.string().trim().max(13, 'Máximo 13 caracteres'),
  })
  .refine((v) => v.ppu !== '' || v.factura !== '' || v.rutFactura !== '', {
    path: ['ppu'],
    error: 'Ingrese la PPU, el Nº Factura o el Rut Factura',
  });

type Modo =
  { modo: 'id'; id: number } | { modo: 'filtro'; filtro: FiltroBusqueda } | { modo: 'nueva' };

function leerUrl(params: URLSearchParams): Modo {
  const id = Number(params.get('id'));
  if (Number.isInteger(id) && id > 0) return { modo: 'id', id };
  const filtro = filtroSchema.safeParse({
    ppu: params.get('ppu') ?? '',
    factura: params.get('factura') ?? '',
    rutFactura: params.get('rutFactura') ?? '',
  });
  return filtro.success ? { modo: 'filtro', filtro: filtro.data } : { modo: 'nueva' };
}

function rutaFiltro(f: FiltroBusqueda) {
  const q = new URLSearchParams();
  if (f.ppu) q.set('ppu', f.ppu);
  if (f.factura) q.set('factura', f.factura);
  if (f.rutFactura) q.set('rutFactura', f.rutFactura);
  return `${RUTA}?${q.toString()}`;
}

const rutaId = (id: number) => `${RUTA}?id=${String(id)}`;
const texto = (n: number | null) => (n === null ? '' : String(n));
const aNumero = (v: string) => (v === '' ? null : Number(v));

/** "$ 62.860", as the ASP shows Inscripción and Notaría (FormatNumber with 0 decimals). */
const pesos = (monto: string) =>
  `$ ${Number(monto.replace(',', '.')).toLocaleString('es-CL', { maximumFractionDigits: 0 })}`;
/** Despacho Correo with 2 decimals, as the ASP. */
const dosDecimales = (monto: string) =>
  Number(monto.replace(',', '.')).toLocaleString('es-CL', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** A saved value outside the list is added so that saving does not change it silently. */
function opcionesMonto(montos: string[], actual: string, etiqueta: (m: string) => string) {
  const opciones: Opcion<string>[] = montos.map((m) => ({ value: m, label: etiqueta(m) }));
  if (actual !== '' && !montos.includes(actual)) opciones.unshift({ value: actual, label: actual });
  return opciones;
}

/** Not saved yet: a value outside the list becomes its first option, as the browser did. */
const enLista = (valor: string, lista: string[]) =>
  lista.includes(valor) ? valor : (lista[0] ?? '');

const seleccione = { value: '', label: '-- Seleccione --' };
const opciones = (lista: { id: number; nombre: string }[]): Opcion<string>[] => [
  seleccione,
  ...lista.map((o) => ({ value: String(o.id), label: o.nombre })),
];

function aFormulario(
  p: PrimeraInscripcion,
  ppuNueva: string,
  catalogos: Catalogos,
): PrimeraInscripcionForm {
  const guardada = p.id !== null;
  const monto = (valor: string, lista: string[]) => (guardada ? valor : enLista(valor, lista));
  const ppu = p.ppu || ppuNueva;
  const ids = Object.fromEntries(LISTAS_ID.map((k) => [k, texto(p[k])])) as Record<
    (typeof LISTAS_ID)[number],
    string
  >;
  const resto = sinCampos(p, ['id'] as const);
  return {
    ...resto,
    ...ids,
    anoFiltro: String(p.anoFiltro),
    ppu,
    ppuDv: p.ppuDv || (ppu ? digitoVerificadorPpu(ppu) : ''),
    nroPlacas: p.nroPlacas === '1' || p.nroPlacas === '2' ? p.nroPlacas : '',
    valorInscripcion: monto(p.valorInscripcion, catalogos.montos.inscripcion),
    valorTramita: monto(p.valorTramita, catalogos.montos.tramita),
    valorServicioTag: monto(p.valorServicioTag, catalogos.montos.servicioTag),
    valorNotaria: monto(p.valorNotaria, catalogos.montos.notaria),
    valorDespachoCorreo: monto(p.valorDespachoCorreo, catalogos.montos.despachoCorreo),
    // Names only: the ASP showed them when the file existed.
  };
}

/** Copy of an object without some of its fields. */
function sinCampos<T extends object, K extends keyof T>(o: T, campos: readonly K[]): Omit<T, K> {
  const fuera = new Set<PropertyKey>(campos);
  return Object.fromEntries(Object.entries(o).filter(([k]) => !fuera.has(k))) as Omit<T, K>;
}

/** What the API receives: the editable fields (it rejects unknown ones), lists as numbers. */
function aDatos(f: PrimeraInscripcionFormValido): DatosPrimeraInscripcion {
  const editables = sinCampos(f, [...SOLO_PANTALLA, ...LISTAS_ID]);
  const ids = Object.fromEntries(LISTAS_ID.map((k) => [k, aNumero(f[k])])) as Record<
    (typeof LISTAS_ID)[number],
    number | null
  >;
  return {
    ...editables,
    ...ids,
    ppu: f.ppu.trim().toUpperCase(),
    ppuDv: f.ppuDv.toUpperCase(),
    anoFiltro: Number(f.anoFiltro),
    despachos: f.despachos.map((d) => sinCampos(d, DESPACHO_SOLO_PANTALLA)),
  };
}

type CampoRut = 'rutCliente' | 'rutRepresentanteLegal' | 'rut' | 'rutEmisor';

/** RUT formatted while typing. An invalid one is only warned, as the ASP did (ValidaRut). */
function CampoRutTexto({
  control,
  name,
  label,
  readOnly,
}: {
  control: Control<PrimeraInscripcionForm>;
  name: CampoRut;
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
      maxLength={name === 'rutRepresentanteLegal' ? 15 : 13}
      format={formatearRut}
      readOnly={readOnly}
      {...(invalido ? { help: 'RUT inválido' } : {})}
    />
  );
}

/**
 * Formulario Primera Inscripción (frmPrimeraInscripcion.asp). /primera-inscripcion is a new one;
 * the Filtro (?ppu, ?factura, ?rutFactura) opens the only match in the active client; ?id=N opens
 * a saved one.
 */
export default function PrimeraInscripcionPage() {
  useRegistroDigitacion('primeraInscripcion');
  const [params] = useSearchParams();
  const url = leerUrl(params);
  const id = url.modo === 'id' ? url.id : null;
  const filtro = url.modo === 'filtro' ? url.filtro : null;
  const porId = usePrimeraInscripcion(id);
  const busqueda = useBusquedaPrimeraInscripcion(filtro);
  const nueva = useNuevaPrimeraInscripcion(url.modo !== 'id');
  const catalogos = useCatalogosPrimeraInscripcion();

  const error = catalogos.error ?? porId.error ?? busqueda.error ?? nueva.error;
  if (error) {
    return (
      <>
        <EncabezadoPantalla titulo={TITULO} ayuda="No se pudo abrir el formulario." />
        <ErrorCarga
          error={error}
          onReintentar={() => {
            void catalogos.refetch();
            if (id !== null) void porId.refetch();
            if (filtro !== null) void busqueda.refetch();
            if (id === null) void nueva.refetch();
          }}
        />
      </>
    );
  }
  const ficha: Ficha | null | undefined =
    url.modo === 'id' ? porId.data : url.modo === 'filtro' ? busqueda.data?.ficha : null;
  const cargando = url.modo === 'filtro' ? !busqueda.data : url.modo === 'id' && !porId.data;
  const base = ficha?.primeraInscripcion ?? nueva.data;
  if (!catalogos.data || !base || cargando) return <Spin aria-label="Cargando" />;

  const actualizado = Math.max(porId.dataUpdatedAt, busqueda.dataUpdatedAt);
  return (
    <Formulario
      key={`${url.modo}-${params.toString()}-${String(actualizado)}`}
      base={base}
      ficha={ficha ?? null}
      filtro={filtro}
      varias={busqueda.data?.varias ?? false}
      productos={busqueda.data?.productos ?? []}
      catalogos={catalogos.data}
    />
  );
}

interface FormularioProps {
  base: PrimeraInscripcion;
  ficha: Ficha | null;
  filtro: FiltroBusqueda | null;
  varias: boolean;
  productos: string[];
  catalogos: Catalogos;
}

function Formulario({ base, ficha, filtro, varias, productos, catalogos }: FormularioProps) {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const onKeyDown = useEnterAsTab();
  const formId = useId();
  const idActual = ficha?.primeraInscripcion.id ?? null;
  const archivos = useArchivosPrimeraInscripcion(idActual);
  const guardar = useGuardarPrimeraInscripcion(idActual);
  const eliminar = useEliminarPrimeraInscripcion();

  const soloLectura = !tienePermiso(sesion, 'primeraInscripcion.editar');
  const puedeEliminar = idActual !== null && tienePermiso(sesion, 'primeraInscripcion.eliminar');

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    subscribe,
    formState: { isDirty },
  } = useForm<PrimeraInscripcionForm, unknown, PrimeraInscripcionFormValido>({
    resolver: zodResolver(formSchema),
    defaultValues: aFormulario(base, ficha ? '' : (filtro?.ppu ?? ''), catalogos),
  });

  const filtroForm = useForm<z.input<typeof filtroSchema>, unknown, z.output<typeof filtroSchema>>({
    resolver: zodResolver(filtroSchema),
    defaultValues: filtro ?? { ppu: '', factura: '', rutFactura: '' },
  });

  useAvisosBusqueda({
    ppuBuscada: filtro === null ? null : rutaFiltro(filtro),
    encontrado: ficha !== null,
    productos,
    mensajeNoExiste: varias ? VARIAS : `${NO_EXISTE}. Puede ingresarlo como nuevo.`,
    claseNotificacion: styles.notificacion,
  });

  const avisoF88 = ficha?.avisos.f88 ?? false;
  useEffect(() => {
    if (avisoF88) void message.warning(AVISO_F88);
  }, [avisoF88, message]);

  // Reactions of the ASP while typing: TAG, Nº Factura → Causa, Marca → its Modelos.
  useEffect(() => {
    const opciones = { shouldDirty: true };
    const fuera = [
      subscribe({
        name: 'tieneTag',
        formState: { values: true },
        callback: ({ values, type }) => {
          if (type !== 'change' || !values.tieneTag) return;
          if (catalogos.montos.servicioTag.includes(SERVICIO_TAG_CON_TAG)) {
            setValue('valorServicioTag', SERVICIO_TAG_CON_TAG, opciones);
          }
          setValue('contratoTelevia', true, opciones);
          setValue('dispositivoTelevia', true, opciones);
        },
      }),
      subscribe({
        name: 'nroFactura',
        formState: { values: true },
        callback: ({ values, type }) => {
          if (type === 'change') setValue('causa', values.nroFactura, opciones);
        },
      }),
      subscribe({
        name: 'marcaId',
        formState: { values: true },
        callback: ({ type }) => {
          if (type === 'change') setValue('modeloId', '', opciones);
        },
      }),
    ];
    return () => {
      fuera.forEach((f) => {
        f();
      });
    };
  }, [subscribe, setValue, catalogos.montos.servicioTag]);

  const marcaId = useWatch({ control, name: 'marcaId' });
  const modelos = useModelos(aNumero(marcaId));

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

  const buscar = filtroForm.handleSubmit((f) => {
    conConfirmacion(() => void navigate(rutaFiltro(f)));
  });

  const nuevo = () => {
    conConfirmacion(() => void navigate(RUTA));
  };

  const salir = () => {
    conConfirmacion(() => void navigate('/'));
  };

  /** Fills the check digit and, in a new one, opens the saved one when the plate has it. */
  const alSalirDePatente = (valor: string) => {
    const ppu = ppuSchema.safeParse(valor);
    if (!ppu.success) return;
    const digito = digitoVerificadorPpu(ppu.data);
    if (digito) setValue('ppuDv', digito, { shouldDirty: true });
    if (idActual !== null || soloLectura) return;
    primeraInscripcionApi
      .buscar({ ppu: ppu.data, factura: '', rutFactura: '' })
      .then(({ ficha: guardada }) => {
        if (!guardada) return;
        void message.warning('PPU ya Existe: se abrió la Primera Inscripción guardada.');
        void navigate(rutaId(guardada.primeraInscripcion.id ?? 0));
      })
      .catch(() => {
        // The check only helps; saving validates it again.
      });
  };

  const fallo = (e: unknown, texto: string) => {
    void message.error(e instanceof Error ? e.message : texto);
  };

  /** "?" of Cód. CIT: marca, modelo and tipo of the code; carga and asientos when it has them. */
  const buscarCit = () => {
    const codigo = getValues('codigoCit').trim();
    if (codigo === '') return;
    const opciones = { shouldDirty: true };
    primeraInscripcionApi.cit(codigo).then(
      (c) => {
        setValue('marcaId', texto(c.marcaId), opciones);
        setValue('modeloId', texto(c.modeloId), opciones);
        setValue('tipoVehiculoId', texto(c.tipoVehiculoId), opciones);
        if (c.carga !== null) setValue('carga', c.carga, opciones);
        if (c.asientos !== null) setValue('nroAsientos', c.asientos, opciones);
      },
      (e: unknown) => {
        fallo(e, 'No se pudo buscar el Código CIT');
      },
    );
  };

  /** "?" of Rut Cliente: last address of the RUT and its data in Personas. */
  const buscarCliente = () => {
    const rut = getValues('rutCliente').trim();
    if (rut === '') return;
    const opciones = { shouldDirty: true };
    primeraInscripcionApi.clientePorRut(rut).then(
      (c) => {
        const poner = (
          campo:
            | 'razonSocialCliente'
            | 'domicilioCliente'
            | 'numDomicilioCliente'
            | 'complementoCliente'
            | 'comunaCliente'
            | 'ciudadCliente',
        ) => {
          const valor = c[campo];
          if (valor !== null) setValue(campo, valor, opciones);
        };
        poner('razonSocialCliente');
        poner('domicilioCliente');
        poner('numDomicilioCliente');
        poner('complementoCliente');
        poner('comunaCliente');
        poner('ciudadCliente');
        if (c.persona) {
          setValue('chkRut', c.persona.chkRut, opciones);
          setValue('chkCi', c.persona.chkCi, opciones);
          setValue('chkEc', c.persona.chkEc, opciones);
          setValue('rutRepresentanteLegal', c.persona.rutRepresentanteLegal ?? '', opciones);
          setValue('nombreRepresentanteLegal', c.persona.nombreRepresentanteLegal ?? '', opciones);
        }
        if (c.razonSocialCliente === null && !c.persona) {
          void message.info('No se encontraron datos para ese RUT');
        }
      },
      (e: unknown) => {
        fallo(e, 'No se pudieron buscar los datos del RUT');
      },
    );
  };

  const onSubmit = handleSubmit(
    (formulario) => {
      guardar.mutate(aDatos(formulario), {
        onSuccess: (guardada) => {
          setStatus('Registro ingresado o actualizado con éxito');
          void message.success('Registro ingresado o actualizado con éxito');
          void navigate(rutaId(guardada.primeraInscripcion.id ?? 0), { replace: true });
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
    if (idActual === null) return;
    modal.confirm({
      title: '¿Esta seguro de eliminar la información?',
      content: `Se eliminará la Primera Inscripción de la patente ${base.ppu}. Esta acción no se puede deshacer.`,
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () =>
        eliminar.mutateAsync(idActual).then(
          () => {
            setStatus('Registro eliminado con éxito');
            void message.success('Registro eliminado con éxito');
            void navigate(RUTA);
          },
          (e: unknown) => {
            const textoError = e instanceof Error ? e.message : 'No se pudo eliminar';
            setStatus(textoError, 'error');
            void message.error(textoError);
          },
        ),
    });
  };

  useAtajos({
    ...(soloLectura ? {} : { 'Ctrl+G': () => void onSubmit() }),
    F3: () => void buscar(),
    Escape: salir,
  });

  const valores = getValues();
  const montos = {
    inscripcion: opcionesMonto(catalogos.montos.inscripcion, valores.valorInscripcion, pesos),
    tramita: opcionesMonto(catalogos.montos.tramita, valores.valorTramita, (m) => m),
    servicioTag: opcionesMonto(catalogos.montos.servicioTag, valores.valorServicioTag, (m) => m),
    notaria: opcionesMonto(catalogos.montos.notaria, valores.valorNotaria, pesos),
    despachoCorreo: opcionesMonto(
      catalogos.montos.despachoCorreo,
      valores.valorDespachoCorreo,
      dosDecimales,
    ),
  };
  const editable = { readOnly: soloLectura };
  const rut = (name: CampoRut, label: string) => (
    <CampoRutTexto control={control} name={name} label={label} readOnly={soloLectura} />
  );
  const lista = (
    name: (typeof LISTAS_ID)[number],
    label: string,
    items: { id: number; nombre: string }[],
    ampliable?: Lista,
  ) => {
    const props = {
      control,
      name,
      label,
      options: opciones(items),
      searchable: items.length > 15,
      ...editable,
    };
    return ampliable ? <CampoLista lista={ampliable} {...props} /> : <CampoSelect {...props} />;
  };
  const casilla = (
    name: Parameters<typeof CampoCasilla<PrimeraInscripcionForm>>[0]['name'],
    label: string,
    textoCasilla?: string,
  ) => (
    <CampoCasilla
      control={control}
      name={name}
      label={label}
      {...(textoCasilla ? { texto: textoCasilla } : {})}
      {...editable}
    />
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
      {idActual !== null && (
        <>
          <BotonesImpresos producto="primeraInscripcion" maestroId={idActual} />
          <BotonesCertificados producto="primeraInscripcion" maestroId={idActual} />
        </>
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

  const ayuda = soloLectura
    ? 'Solo consulta. Busque por PPU, Nº Factura o Rut Factura.'
    : 'Primera inscripción del vehículo. Busque por PPU, Nº Factura o Rut Factura en el cliente activo. Los campos marcados con * son obligatorios.';
  const duplicados = ficha?.avisos.duplicados ?? [];

  return (
    <>
      <EncabezadoPantalla
        titulo={idActual === null ? `Nueva ${TITULO}` : TITULO}
        ayuda={ayuda}
        acciones={acciones}
      />

      {duplicados.length > 0 && (
        <Alert
          className={styles.duplicados}
          type="error"
          showIcon
          title="Nro. de Motor o de Chasis repetido"
          description={
            <ul>
              {duplicados.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          }
        />
      )}

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtro">
          <CampoTexto
            control={filtroForm.control}
            name="ppu"
            label="PPU"
            maxLength={6}
            format={(v) => v.toUpperCase()}
          />
          <CampoTexto
            control={filtroForm.control}
            name="factura"
            label="Nº Factura"
            maxLength={18}
          />
          <CampoTexto
            control={filtroForm.control}
            name="rutFactura"
            label="Rut Factura"
            maxLength={13}
            format={formatearRut}
          />
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit" icon={<SearchOutlined />}>
              Buscar (F3)
            </Button>
          </div>
        </GrupoCampos>
      </form>

      <form id={formId} onSubmit={(event) => void onSubmit(event)} onKeyDown={onKeyDown} noValidate>
        <GrupoCampos legend="Tramita">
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
              label="PPU"
              maxLength={6}
              required={!soloLectura}
              format={(v) => v.toUpperCase()}
              onBlur={alSalirDePatente}
              {...editable}
            />
            <CampoTexto control={control} name="ppuDv" label="DV" maxLength={1} {...editable} />
          </FilaCampos>
          <CampoPdf label="PDF TAG" enlace={archivos.data?.pdfTag} />
          {lista('estadoId', 'Estado', catalogos.estados, 'estados')}
          <CampoTexto
            control={control}
            name="nroOperacion"
            label="Nº Operación o Contrato"
            maxLength={15}
            {...editable}
          />
          <CampoTexto control={control} name="origen" label="Origen" maxLength={10} {...editable} />
          <CampoTexto control={control} name="nroOperacionMt" label="Nº Operación M.T." readOnly />
          <CampoTexto control={control} name="codigoCit" label="Cód. CIT" readOnly />
          <CampoTexto
            control={control}
            name="nroFactura"
            label="Nº Factura"
            maxLength={18}
            help="Se copia en Nº Documento o Causa"
            {...editable}
          />
          <FilaCampos>
            {rut('rutCliente', 'Rut Cliente')}
            {!soloLectura && (
              <div className={styles.botonCampo}>
                <Button
                  icon={<QuestionOutlined />}
                  onClick={buscarCliente}
                  aria-label="Buscar los datos del cliente por su RUT"
                />
              </div>
            )}
          </FilaCampos>
          <CampoFecha
            control={control}
            name="vencimientoContrato"
            label="Vcto.Cto.L."
            {...editable}
          />
          <CampoTexto
            control={control}
            name="razonSocialCliente"
            label="Razón Social/Nombre Cliente"
            maxLength={300}
            {...editable}
          />
          {rut('rutRepresentanteLegal', 'Rut Rep.Legal')}
          <CampoTexto
            control={control}
            name="nombreRepresentanteLegal"
            label="Nombre Rep.Legal"
            maxLength={255}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="domicilioCliente"
            label="Calle"
            maxLength={255}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="numDomicilioCliente"
            label="Número"
            maxLength={10}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="complementoCliente"
            label="Complemento"
            maxLength={128}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="comunaCliente"
            label="Comuna"
            maxLength={60}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="ciudadCliente"
            label="Ciudad"
            maxLength={60}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="contacto"
            label="Contacto"
            maxLength={128}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="telefonoContacto"
            label="Teléfono Contacto"
            maxLength={15}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="emailContacto"
            label="EMail Contacto"
            maxLength={128}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="nroSolicitud"
            label="Nº Solicitud"
            maxLength={18}
            {...editable}
          />
          {casilla('entregaListado', 'Entrega Listado')}
          <CampoTexto
            control={control}
            name="oficina"
            label="Oficina"
            maxLength={50}
            {...editable}
          />
          <CampoFecha
            control={control}
            name="fechaSolicitudRnvm"
            label="Fecha Solicitud RNVM"
            {...editable}
          />
          <FilaCampos>
            {casilla('chkRut', 'RUT')}
            {casilla('chkEc', 'EC')}
            {casilla('chkCi', 'CI')}
          </FilaCampos>
          <CampoTexto
            control={control}
            name="nroValija"
            label="Nº Valija"
            maxLength={8}
            {...editable}
          />
          {casilla('entregaValija', 'Entrega Valija')}
          <CampoTexto
            control={control}
            name="ejecutivo"
            label="Ejecutivo"
            maxLength={100}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="sucursal"
            label="Sucursal"
            maxLength={100}
            {...editable}
          />
          <CampoFecha
            control={control}
            name="fechaRecepcionBanco"
            label="Fecha Recepción Banco"
            {...editable}
          />
          <CampoFecha control={control} name="fechaPadron" label="Fecha Padrón" {...editable} />
          <CampoTexto
            control={control}
            name="claveCorreo"
            label="Codigo Despacho Correo"
            maxLength={50}
            {...editable}
          />
          {lista(
            'observacionEntregaId',
            'Observación entrega',
            catalogos.observacionesEntrega,
            'observacionesEntrega',
          )}
          <CampoSelect
            control={control}
            name="nroPlacas"
            label="Nº Placas"
            options={[
              { value: '', label: '-' },
              { value: '1', label: '1' },
              { value: '2', label: '2' },
            ]}
            {...editable}
          />
          <FilaCampos>
            {casilla('tieneTag', 'TAG')}
            {casilla('chkPlacas', 'Placas')}
          </FilaCampos>
          <CampoFecha
            control={control}
            name="fechaIngresoRnvm"
            label="Fecha Ingreso RNVM"
            {...editable}
          />
          <CampoAreaTexto
            control={control}
            name="comentario"
            label="Observaciones"
            maxLength={1024}
            rows={3}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="correlativo"
            label="Correlativo Entrega"
            maxLength={9}
            {...editable}
          />
          <CampoTexto control={control} name="folio" label="Folio" maxLength={18} {...editable} />
          <CampoTexto
            control={control}
            name="estadoMeraTenencia"
            label="Estado Mera Tenencia"
            readOnly
          />
          <CampoSelect
            control={control}
            name="valorInscripcion"
            label="Valor 1ra Inscripción"
            options={montos.inscripcion}
            {...editable}
          />
          <CampoSelect
            control={control}
            name="valorTramita"
            label="Valor Tramita"
            options={montos.tramita}
            {...editable}
          />
          <CampoSelect
            control={control}
            name="valorServicioTag"
            label="Valor Servicio TAG"
            options={montos.servicioTag}
            {...editable}
          />
          <CampoSelect
            control={control}
            name="valorNotaria"
            label="Valor Notaria"
            options={montos.notaria}
            {...editable}
          />
          <CampoSelect
            control={control}
            name="valorDespachoCorreo"
            label="Valor Despacho Correo"
            options={montos.despachoCorreo}
            {...editable}
          />
          <CampoTexto control={control} name="fechaIngresoTag" label="Fecha Ingreso TAG" readOnly />
          <FilaCampos>
            {casilla('chkF88', 'F88')}
            <CampoTexto
              control={control}
              name="valorF88"
              label="Valor"
              maxLength={10}
              {...editable}
            />
          </FilaCampos>
        </GrupoCampos>

        <GrupoCampos legend="Documentos">
          {casilla(
            'fotocopiaLegalizadaCert5594',
            'Fotocopia legalizada de cert. de cumplimiento ds 55/94',
          )}
          {casilla('fotocopiaRutBanco', 'Fotocopia RUT Banco')}
          <FilaCampos>
            {casilla('chk1U', 'Certificado DS 55/94 /Homologación', '1u.')}
            {casilla('chk2U', '2u.')}
            {casilla('chk3U', '3u.')}
            {casilla('chk4U', '4u.')}
          </FilaCampos>
          {casilla('solicitudPrimera', 'Solicitud de 1a.Inscripción')}
          {casilla('certificadoLeasing', 'Certificado de Leasing')}
          {casilla('certificadoCombustibles', 'Certificado Combustibles')}
          {casilla('contratoTelevia', 'Contrato Televia')}
          {casilla('convenioPac', 'Convenio PAC')}
          {casilla('dispositivoTelevia', 'Dispositivo Televia')}
          {casilla('contratoLeasing', 'Contrato leasing')}
          {casilla('padron', 'Padron')}
          {casilla('pendienteContrato', 'Pendiente Contrato')}
          {casilla('pendienteAnotacionMeratenencia', 'Pendiente Anotación Mera Tenencia')}
          {casilla('despachoExterno', 'Despacho Externo')}
          {casilla('informativoSeguro', 'Informativo Seguro')}
        </GrupoCampos>

        <GrupoCampos legend="Datos Vehículo">
          {lista('tipoVehiculoId', 'Tipo Vehículo', catalogos.tiposVehiculo, 'tiposVehiculo')}
          {lista('marcaId', 'Marca', catalogos.marcas, 'marcas')}
          <CampoLista
            lista="modelos"
            marcaId={aNumero(marcaId)}
            control={control}
            name="modeloId"
            label="Modelo"
            options={opciones(modelos.data ?? [])}
            loading={modelos.isFetching}
            searchable
            {...editable}
          />
          <CampoTexto
            control={control}
            name="anoFabricacion"
            label="Año Fabricación"
            maxLength={4}
            {...editable}
          />
          <CampoTexto control={control} name="color" label="Color" maxLength={50} {...editable} />
          <CampoTexto
            control={control}
            name="nroPuertas"
            label="Puertas"
            maxLength={4}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="nroAsientos"
            label="Asientos"
            maxLength={4}
            {...editable}
          />
          <CampoTexto control={control} name="carga" label="Carga" maxLength={18} {...editable} />
          {lista('unidadCargaId', 'Unidad de Carga', catalogos.unidadesCarga, 'unidadesCarga')}
          <CampoTexto
            control={control}
            name="nroMotor"
            label="Nº Motor"
            maxLength={50}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="nroChasis"
            label="Nº Chasis"
            maxLength={50}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="nroSerie"
            label="Nº Serie"
            maxLength={50}
            {...editable}
          />
          <CampoTexto control={control} name="nroVin" label="Nº VIN" maxLength={50} {...editable} />
          {lista('combustibleId', 'Combustible', catalogos.combustibles, 'combustibles')}
          <CampoTexto
            control={control}
            name="pesoBruto"
            label="Peso Bruto"
            maxLength={18}
            {...editable}
          />
          {lista('unidadPesoId', 'Unidad Peso', catalogos.unidadesCarga, 'unidadesCarga')}
          <CampoTexto
            control={control}
            name="traccion"
            label="Tracción"
            maxLength={4}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="potenciaMotor"
            label="Potencia Motor"
            maxLength={50}
            {...editable}
          />
          {lista(
            'unidadPotenciaId',
            'Unidad Potencia',
            catalogos.unidadesPotencia,
            'unidadesPotencia',
          )}
          {lista('carroceriaId', 'Carrocería', catalogos.carrocerias, 'carrocerias')}
          <CampoTexto
            control={control}
            name="otraCarroceria"
            label="Otra Carrocería"
            maxLength={128}
            {...editable}
          />
          <CampoTexto
            control={control}
            name="nroEjes"
            label="Nº y Disp. Ejes"
            maxLength={20}
            {...editable}
          />
          <FilaCampos>
            <CampoTexto
              control={control}
              name="codigoCit"
              label="Cód. CIT"
              maxLength={50}
              {...editable}
            />
            {!soloLectura && (
              <div className={styles.botonCampo}>
                <Button
                  icon={<QuestionOutlined />}
                  onClick={buscarCit}
                  aria-label="Buscar marca, modelo y tipo por el Código CIT"
                />
              </div>
            )}
          </FilaCampos>
        </GrupoCampos>

        <div className={styles.columnas}>
          <GrupoCampos legend="Datos del Adquirente o Nuevo Propietario" unaColumna>
            {rut('rut', 'Rut')}
            <CampoTexto
              control={control}
              name="razonSocial"
              label="Razón Social/Nombre"
              maxLength={500}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="domicilio"
              label="Calle"
              maxLength={255}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="numDomicilio"
              label="Numero"
              maxLength={10}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="complemento"
              label="Complemento"
              maxLength={128}
              {...editable}
            />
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
          </GrupoCampos>

          <GrupoCampos legend="Descripción de los documentos recibidos" unaColumna>
            {lista('tipoDocumentoId', 'Tipo Documento', catalogos.tiposDocumento, 'tiposDocumento')}
            <CampoTexto
              control={control}
              name="naturalezaAdquisicion"
              label="Naturaleza Adquisición"
              maxLength={255}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="causa"
              label="Nº Documento o Causa"
              maxLength={18}
              {...editable}
            />
            {rut('rutEmisor', 'Rut Factura')}
            <CampoTexto
              control={control}
              name="razonSocialProveedor"
              label="Razón Social Proveedor"
              maxLength={300}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="netoFactura"
              label="Valor Neto Factura"
              maxLength={15}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="ivaFactura"
              label="Valor IVA Factura"
              maxLength={15}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="precioVenta"
              label="Valor Total Factura"
              maxLength={15}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="lugarDocumento"
              label="Lugar Documento"
              maxLength={60}
              {...editable}
            />
            <CampoFecha
              control={control}
              name="fechaDocumento"
              label="Fecha de Documento"
              {...editable}
            />
            <CampoTexto
              control={control}
              name="autorizante"
              label="Nombre Autorizante o Emisor del Documento"
              maxLength={255}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="acreedor"
              label="Acreedor/Beneficiario/Demandante"
              maxLength={5}
              {...editable}
            />
            <CampoPdf label="PDF" enlace={archivos.data?.pdf} />
          </GrupoCampos>
        </div>

        <div className={styles.columnas}>
          <GrupoCampos legend="Despacho Placa" unaColumna>
            {casilla('imprimirParaDespacho', 'Imprimir para Entrega')}
            {casilla('solicitaDespacho', 'Solicita Despacho')}
            <CampoTexto
              control={control}
              name="codigoDespachoCorreo"
              label="Código Despacho Placas"
              readOnly
            />
            {casilla('estadoEntrega', 'Estado Entrega', 'Entrega Efectuada')}
            <CampoPdf label="PDF Entrega" enlace={archivos.data?.pdfEntrega} />
            {lista('observacionCorreoId', 'Observaciones', catalogos.observacionesCorreo)}
            <CampoFecha
              control={control}
              name="fechaRecepcionPadron"
              label="Fecha Recepción D.Placa"
              {...editable}
            />
            <CampoFecha control={control} name="fechaEntrega" label="Fecha Entrega" {...editable} />
          </GrupoCampos>

          <GrupoCampos legend="Despacho Padron" unaColumna>
            {casilla('imprimirParaDespachoPadron', 'Imprimir para Entrega')}
            {casilla('solicitaDespachoPadron', 'Solicita Despacho')}
            <CampoTexto
              control={control}
              name="codigoDespachoPadron"
              label="Código Despacho Padron"
              readOnly
            />
            {casilla('estadoEntregaPadron', 'Estado Entrega', 'Entrega Efectuada')}
            {lista('observacionCorreoPadronId', 'Observaciones', catalogos.observacionesCorreo)}
            <CampoFecha
              control={control}
              name="fechaRecepcionPadronP"
              label="Fecha Recepción Padron"
              {...editable}
            />
            <CampoTexto
              control={control}
              name="fechaEntregaPadron"
              label="Fecha Entrega"
              readOnly
            />
          </GrupoCampos>
        </div>

        <div className={styles.columnas}>
          {LEGENDS_DESPACHO.map((legend, i) => (
            <BloqueDespacho
              key={legend}
              legend={legend}
              indice={i}
              control={control}
              soloLectura={soloLectura}
            />
          ))}
        </div>
      </form>

      <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
    </>
  );
}

/**
 * A despacho block. Only DESPACHO 1 edits Origen and the products; in 2 and 3 they are shown
 * read-only, as the ASP. Dates, codes and PDFs come from the despacho loads.
 */
function BloqueDespacho({
  legend,
  indice,
  control,
  soloLectura,
}: {
  legend: string;
  indice: number;
  control: Control<PrimeraInscripcionForm>;
  soloLectura: boolean;
}) {
  const p = `despachos.${String(indice)}` as `despachos.${number}`;
  const fijo = soloLectura || indice > 0;
  const editable = { readOnly: soloLectura };
  return (
    <GrupoCampos legend={legend} unaColumna>
      <CampoTexto
        control={control}
        name={`${p}.origen`}
        label="Origen"
        maxLength={50}
        readOnly={fijo}
      />
      <FilaCampos>
        <CampoCasilla
          control={control}
          name={`${p}.placas`}
          label="Producto"
          texto="Placas"
          readOnly={fijo}
        />
        <CampoCasilla control={control} name={`${p}.tag`} label="Tag" readOnly={fijo} />
        <CampoCasilla control={control} name={`${p}.padron`} label="Padron" readOnly={fijo} />
        <CampoCasilla control={control} name={`${p}.certificados`} label="L/C" readOnly={fijo} />
        <CampoCasilla control={control} name={`${p}.soap`} label="SOAP" readOnly={fijo} />
      </FilaCampos>
      <CampoCasilla
        control={control}
        name={`${p}.solicitaDespacho`}
        label="Solicita Despacho"
        {...editable}
      />
      <CampoCasilla
        control={control}
        name={`${p}.imprimirEntrega`}
        label="Imprimir para Entrega"
        {...editable}
      />
      <CampoCasilla
        control={control}
        name={`${p}.estadoEntrega`}
        label="Estado Entrega"
        texto="Entrega Efectuada"
        {...editable}
      />
      <CampoTexto control={control} name={`${p}.pdfEntrega`} label="PDF Entrega" readOnly />
      <CampoAreaTexto
        control={control}
        name={`${p}.observaciones`}
        label="Observaciones"
        maxLength={500}
        rows={3}
        {...editable}
      />
      <CampoTexto control={control} name={`${p}.fechaRecepcion`} label="Fecha Recepción" readOnly />
      <CampoTexto control={control} name={`${p}.fechaEntrega`} label="Fecha Entrega" readOnly />
      <CampoTexto control={control} name={`${p}.codigoDespacho`} label="Codigo Despacho" readOnly />
      <CampoTexto
        control={control}
        name={`${p}.fechaRecepcionChxp`}
        label="Fecha Recepción CHXP"
        readOnly
      />
      <CampoTexto
        control={control}
        name={`${p}.fechaEntregaChxp`}
        label="Fecha Entrega CHPX"
        readOnly
      />
      <CampoTexto
        control={control}
        name={`${p}.codigoDespachoChxp`}
        label="Codigo Despacho CHPX"
        readOnly
      />
      <CampoTexto control={control} name={`${p}.pdfEntregaChxp`} label="PDF Entrega" readOnly />
    </GrupoCampos>
  );
}
