import {
  DeleteOutlined,
  LogoutOutlined,
  PlusOutlined,
  QuestionOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Spin } from 'antd';
import { useEffect, useId } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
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
import {
  NO_EXISTE,
  busquedaPpuSchema,
  opcionesAno,
  ppuSchema,
  rutaFormulario,
  useAvisosBusqueda,
} from '../formulario-producto/comun';
import {
  transferenciaApi,
  useArchivosTransferencia,
  useBusquedaTransferencia,
  useCatalogosTransferencia,
  useEliminarTransferencia,
  useGuardarTransferencia,
  useModelos,
  useNuevaTransferencia,
} from './api';
import { derechoMunicipal } from './derecho-municipal';
import styles from './transferencia.module.css';
import {
  LISTAS_ID,
  SOLO_PANTALLA,
  formSchema,
  type Catalogos,
  type DatosTransferencia,
  type Transferencia,
  type TransferenciaForm,
  type TransferenciaFormValido,
} from './schemas';
import type { TipoTransferencia } from './tipos';

const CAMPOS = Object.keys(formSchema.shape) as (keyof TransferenciaForm)[];
const DESDE_PRIMERA = `${NO_EXISTE}, Se rescataron los datos del vehiculo desde la Primera inscripcion`;
const GUARDADO = 'Los datos fueron guardados';

const texto = (n: number | null) => (n === null ? '' : String(n));
const aNumero = (v: string) => (v === '' ? null : Number(v));

/** "$ 27.540", as the ASP shows Notaría, Transferencia and CAV (FormatNumber with 0 decimals). */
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

/** Copy of an object without some of its fields. */
function sinCampos<T extends object, K extends keyof T>(o: T, campos: readonly K[]): Omit<T, K> {
  const fuera = new Set<PropertyKey>(campos);
  return Object.fromEntries(Object.entries(o).filter(([k]) => !fuera.has(k))) as Omit<T, K>;
}

function aFormulario(t: Transferencia, ppuNueva: string, catalogos: Catalogos): TransferenciaForm {
  const guardada = t.id !== null;
  const monto = (valor: string, lista: string[]) => (guardada ? valor : enLista(valor, lista));
  const ppu = t.ppu || ppuNueva;
  const ids = Object.fromEntries(LISTAS_ID.map((k) => [k, texto(t[k])])) as Record<
    (typeof LISTAS_ID)[number],
    string
  >;
  return {
    ...sinCampos(t, ['id', 'aBanco'] as const),
    ...ids,
    anoFiltro: String(t.anoFiltro),
    observacionesLimbo: t.observacionesLimbo.map(String),
    ppu,
    ppuDv: t.ppuDv || (ppu ? digitoVerificadorPpu(ppu) : ''),
    valorTramita: monto(t.valorTramita, catalogos.montos.tramita),
    valorNotaria: monto(t.valorNotaria, catalogos.montos.notaria),
    valorTransferencia: monto(t.valorTransferencia, catalogos.montos.transferencia),
    valorCav: monto(t.valorCav, catalogos.montos.cav),
    valorDespachoCorreo: monto(t.valorDespachoCorreo, catalogos.montos.despachoCorreo),
  };
}

/** What the API receives: the editable fields (it rejects unknown ones), lists as numbers. */
function aDatos(f: TransferenciaFormValido): DatosTransferencia {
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
    observacionesLimbo: f.observacionesLimbo.map(Number),
  };
}

type CampoRut = 'rutCliente' | 'rutEmisor' | 'rutPropietarioActual' | 'rutAdquirente';

/** RUT formatted while typing. An invalid one is only warned: the ASP did not check it. */
function CampoRutTexto({
  control,
  name,
  label,
  maxLength,
  readOnly,
}: {
  control: Control<TransferenciaForm>;
  name: CampoRut;
  label: string;
  maxLength: number;
  readOnly: boolean;
}) {
  const valor = useWatch({ control, name });
  const invalido = valor.trim() !== '' && !esRutValido(valor);
  return (
    <CampoTexto
      control={control}
      name={name}
      label={label}
      maxLength={maxLength}
      format={formatearRut}
      readOnly={readOnly}
      {...(invalido ? { help: 'RUT inválido' } : {})}
    />
  );
}

/**
 * Formulario Transferencia (frmTransferencia.asp, and frmTransferenciaBanco.asp with the type
 * TRANSFERENCIA_BANCO). /transferencia is a new one; /transferencia?ppu=X searches the plate in the active client and opens it. Without a
 * Transferencia, the data of the Primera Inscripción of the plate fill a new one, as the ASP.
 */
export default function TransferenciaPage({ tipo }: { tipo: TipoTransferencia }) {
  useRegistroDigitacion(tipo.pantalla);
  const [params] = useSearchParams();
  const buscada = ppuSchema.safeParse(params.get('ppu') ?? '');
  const ppu = buscada.success ? buscada.data : null;
  const busqueda = useBusquedaTransferencia(tipo.recurso, ppu);
  const nueva = useNuevaTransferencia(tipo.recurso);
  const catalogos = useCatalogosTransferencia(tipo.recurso);

  const error = catalogos.error ?? busqueda.error ?? nueva.error;
  if (error) {
    return (
      <>
        <EncabezadoPantalla titulo={tipo.nombre} ayuda="No se pudo abrir el formulario." />
        <ErrorCarga
          error={error}
          onReintentar={() => {
            void catalogos.refetch();
            void nueva.refetch();
            if (ppu !== null) void busqueda.refetch();
          }}
        />
      </>
    );
  }
  const encontrada = ppu === null ? null : (busqueda.data?.transferencia ?? null);
  const base = encontrada ?? nueva.data;
  if (!catalogos.data || !base || (ppu !== null && busqueda.isPending)) {
    return <Spin aria-label="Cargando" />;
  }
  return (
    <Formulario
      key={`${ppu ?? ''}-${String(busqueda.dataUpdatedAt)}`}
      tipo={tipo}
      base={base}
      encontrada={encontrada !== null}
      desdePrimeraInscripcion={busqueda.data?.desdePrimeraInscripcion ?? false}
      ppuBuscada={ppu}
      productos={busqueda.data?.productos ?? []}
      catalogos={catalogos.data}
    />
  );
}

interface FormularioProps {
  tipo: TipoTransferencia;
  base: Transferencia;
  encontrada: boolean;
  desdePrimeraInscripcion: boolean;
  ppuBuscada: string | null;
  productos: string[];
  catalogos: Catalogos;
}

function Formulario({
  tipo,
  base,
  encontrada,
  desdePrimeraInscripcion,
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
  const { recurso } = tipo;
  const inicio = `/${recurso}`;
  // Data taken from the Primera Inscripción are a new Transferencia (no id yet).
  const ppuActual = base.id === null ? null : base.ppu;
  const archivos = useArchivosTransferencia(recurso, ppuActual);
  const guardar = useGuardarTransferencia(recurso, ppuActual);
  const eliminar = useEliminarTransferencia(recurso);

  const soloLectura = !tienePermiso(sesion, 'transferencia.editar');
  const puedeEliminar = ppuActual !== null && tienePermiso(sesion, 'transferencia.eliminar');
  const verAlzamiento = tienePermiso(sesion, 'alzamiento.ver');

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    subscribe,
    formState: { isDirty },
  } = useForm<TransferenciaForm, unknown, TransferenciaFormValido>({
    resolver: zodResolver(formSchema),
    defaultValues: aFormulario(base, encontrada ? '' : (ppuBuscada ?? ''), catalogos),
  });

  const buscarForm = useForm<z.input<typeof busquedaPpuSchema>, unknown, { ppu: string }>({
    resolver: zodResolver(busquedaPpuSchema),
    defaultValues: { ppu: ppuBuscada ?? '' },
  });

  useAvisosBusqueda({
    ppuBuscada,
    encontrado: encontrada && !desdePrimeraInscripcion,
    idAbierto: base.id,
    productos,
    mensajeNoExiste: desdePrimeraInscripcion
      ? DESDE_PRIMERA
      : `${NO_EXISTE}. Puede ingresarlo como nuevo.`,
    claseNotificacion: styles.notificacion,
  });

  // Reactions of the ASP while typing: Nro.Factura → N° Documento, Marca → its Modelos, and a new
  // Propietario Actual replaces the RUT below and empties its name and address.
  useEffect(() => {
    const opciones = { shouldDirty: true };
    const fuera = [
      subscribe({
        name: 'nroFactura',
        formState: { values: true },
        callback: ({ values, type }) => {
          if (type === 'change') setValue('nroDocumento', values.nroFactura, opciones);
        },
      }),
      subscribe({
        name: 'marcaId',
        formState: { values: true },
        callback: ({ type }) => {
          if (type === 'change') setValue('modeloId', '', opciones);
        },
      }),
      subscribe({
        name: 'propietarioActual',
        formState: { values: true },
        callback: ({ values, type }) => {
          if (type !== 'change' || values.propietarioActual === values.rutPropietarioActual) return;
          setValue('rutPropietarioActual', values.propietarioActual, opciones);
          for (const campo of [
            'razonSocialPropietarioActual',
            'direccionPropietarioActual',
            'nroDireccionPropietarioActual',
            'complementoPropietarioActual',
            'comunaPropietarioActual',
            'ciudadPropietarioActual',
          ] as const) {
            setValue(campo, '', opciones);
          }
        },
      }),
    ];
    return () => {
      fuera.forEach((f) => {
        f();
      });
    };
  }, [subscribe, setValue]);

  const marcaId = useWatch({ control, name: 'marcaId' });
  const modelos = useModelos(recurso, aNumero(marcaId));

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
    void navigate(rutaFormulario(inicio, ppu));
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

  /** Fills the check digit of the plate (AsignaDVPPU of the ASP). */
  const alSalirDePatente = (valor: string) => {
    const ppu = ppuSchema.safeParse(valor);
    if (!ppu.success) return;
    const digito = digitoVerificadorPpu(ppu.data);
    if (digito) setValue('ppuDv', digito, { shouldDirty: true });
  };

  const alSalirDeAvaluo = () => {
    const [precio, avaluo] = getValues(['precioVenta', 'avaluoFiscal']);
    setValue('derechoMunicipal', derechoMunicipal(precio, avaluo), { shouldDirty: true });
  };

  /**
   * "?" next to Rut Cliente and RUT Adquirente (BuscaDireccionRut of the ASP): the last address of
   * the RUT fills the Adquirente. Both buttons fill the Adquirente, as the ASP.
   */
  const buscarDireccion = (campoRut: 'rutCliente' | 'rutAdquirente') => {
    const rut = getValues(campoRut).trim();
    if (rut === '') return;
    const opciones = { shouldDirty: true };
    transferenciaApi.direccion(recurso, rut).then(
      (d) => {
        if (!d) {
          void message.info('No se encontraron datos para ese RUT');
          return;
        }
        setValue('razonSocialAdquirente', d.razonSocial ?? '', opciones);
        setValue('direccionAdquirente', d.direccion ?? '', opciones);
        setValue('nroDireccionAdquirente', d.numero ?? '', opciones);
        setValue('complementoAdquirente', d.complemento ?? '', opciones);
        setValue('comunaAdquirente', d.comuna ?? '', opciones);
        setValue('ciudadAdquirente', d.ciudad ?? '', opciones);
      },
      (e: unknown) => {
        void message.error(
          e instanceof Error ? e.message : 'No se pudieron buscar los datos del RUT',
        );
      },
    );
  };

  const onSubmit = handleSubmit(
    (formulario) => {
      guardar.mutate(aDatos(formulario), {
        onSuccess: (guardada) => {
          setStatus(GUARDADO);
          void message.success(GUARDADO);
          void navigate(rutaFormulario(inicio, guardada.ppu), { replace: true });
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
      content: `Se eliminará la ${tipo.nombre} de la patente ${ppuActual}. Esta acción no se puede deshacer.`,
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () =>
        eliminar.mutateAsync(ppuActual).then(
          () => {
            setStatus(`${tipo.nombre} eliminada`);
            void message.success(`${tipo.nombre} eliminada`);
            abrir(null);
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
    tramita: opcionesMonto(catalogos.montos.tramita, valores.valorTramita, (m) => m),
    notaria: opcionesMonto(catalogos.montos.notaria, valores.valorNotaria, pesos),
    transferencia: opcionesMonto(catalogos.montos.transferencia, valores.valorTransferencia, pesos),
    cav: opcionesMonto(catalogos.montos.cav, valores.valorCav, pesos),
    despachoCorreo: opcionesMonto(
      catalogos.montos.despachoCorreo,
      valores.valorDespachoCorreo,
      dosDecimales,
    ),
  };
  const opcionesObservaciones = catalogos.observacionesLimbo.map((o) => ({
    value: String(o.id),
    label: o.texto,
  }));
  const opcionesModelo: Opcion<string>[] = [
    seleccione,
    ...(modelos.data ?? []).map((m) => ({ value: String(m.id), label: m.nombre })),
  ];
  const editable = { readOnly: soloLectura };
  const campo = (
    name: Parameters<typeof CampoTexto<TransferenciaForm>>[0]['name'],
    label: string,
    maxLength: number,
  ) => (
    <CampoTexto control={control} name={name} label={label} maxLength={maxLength} {...editable} />
  );
  const fecha = (
    name: Parameters<typeof CampoFecha<TransferenciaForm>>[0]['name'],
    label: string,
  ) => <CampoFecha control={control} name={name} label={label} {...editable} />;
  const rut = (name: CampoRut, label: string, maxLength = 13) => (
    <CampoRutTexto
      control={control}
      name={name}
      label={label}
      maxLength={maxLength}
      readOnly={soloLectura}
    />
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
  const monto = (
    name:
      'valorTramita' | 'valorNotaria' | 'valorTransferencia' | 'valorCav' | 'valorDespachoCorreo',
    label: string,
    items: Opcion<string>[],
  ) => (
    <CampoLista
      lista={name}
      control={control}
      name={name}
      label={label}
      options={items}
      {...editable}
    />
  );
  const casilla = (
    name: Parameters<typeof CampoCasilla<TransferenciaForm>>[0]['name'],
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
  const botonRut = (campoRut: 'rutCliente' | 'rutAdquirente', etiqueta: string) =>
    !soloLectura && (
      <div className={styles.botonCampo}>
        <Button
          icon={<QuestionOutlined />}
          onClick={() => {
            buscarDireccion(campoRut);
          }}
          aria-label={etiqueta}
        />
      </div>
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
      {base.id !== null && (
        <>
          <BotonesImpresos producto="transferencia" maestroId={base.id} />
          {tipo.certificados && (
            <BotonesCertificados producto="transferencia" maestroId={base.id} />
          )}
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

  // "TRANSFERENCIA A BANCO" or "A CLIENTE" once the form shows data, as the ASP.
  const titulo = encontrada
    ? `Transferencia a ${base.aBanco ? 'Banco' : 'Cliente'}`
    : `Nueva ${tipo.nombre}`;
  const ayuda = soloLectura
    ? 'Solo consulta. Busque por patente.'
    : 'Transferencia del vehículo. Busque por patente en el cliente activo. Los campos marcados con * son obligatorios.';
  const estadoAlzamiento = base.estadoAlzamiento;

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
          <div className={styles.botonesFiltro}>
            <Button htmlType="submit" icon={<SearchOutlined />}>
              Buscar (F3)
            </Button>
          </div>
        </GrupoCampos>
      </form>

      <form id={formId} onSubmit={(event) => void onSubmit(event)} onKeyDown={onKeyDown} noValidate>
        <GrupoCampos legend="Proceso Tramita">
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
          {campo('nroOperacion', 'Nro.Operación', 15)}
          <CampoTexto
            control={control}
            name="nroFactura"
            label="Nro.Factura"
            maxLength={15}
            help="Se copia en N° Documento"
            {...editable}
          />
          {campo('codigoCliente', 'Codigo Cliente', 20)}
          {campo('material', 'Nro.material / Bien', 10)}
          {fecha('fechaRecepcionBanco', 'Fecha Recepción Banco')}
          {fecha('fechaPadron', 'Fecha Padrón')}
          <FilaCampos>
            {rut('rutCliente', 'Rut Cliente')}
            {botonRut('rutCliente', 'Buscar la dirección del Rut Cliente para el Adquirente')}
          </FilaCampos>
          {campo('origen', 'Origen', 50)}
          {fecha('vencimientoContrato', 'Vcto.Cto.L.')}
          {casilla('inscripcionOriginal', 'Inscripción Original')}
          {campo('razonSocialCliente', 'Razón Social/Nombre Cliente', 300)}
          <CampoAreaTexto
            control={control}
            name="comentario"
            label="Observaciones"
            maxLength={1024}
            rows={3}
            {...editable}
          />
          {campo('domicilioCliente', 'Calle', 255)}
          {campo('numDomicilioCliente', 'Número', 10)}
          {campo('complementoCliente', 'Complemento', 128)}
          {campo('comunaCliente', 'Comuna', 60)}
          {campo('ciudadCliente', 'Ciudad', 60)}
          {campo('claveCorreo', 'Clave Correo', 15)}
          {campo('contactoCliente', 'Contacto', 128)}
          {campo('correlativo', 'Correlativo Entrega', 9)}
          {campo('telefonoContactoCliente', 'Teléfono Contacto', 15)}
          {campo('folio', 'Folio', 18)}
          {campo('emailContactoCliente', 'EMail Contacto', 128)}
          <CampoMultiple
            control={control}
            name="observacionesLimbo"
            label="Observaciones Limbo"
            options={opcionesObservaciones}
          />
          {lista('estadoId', 'Estado', catalogos.estados)}
          <FilaCampos>
            <CampoTexto
              control={control}
              name="estadoAlzamiento"
              label="Estado Alzamiento"
              readOnly
            />
            {estadoAlzamiento !== '' && verAlzamiento && (
              <div className={styles.enlaceCampo}>
                <Link to={rutaFormulario('/alzamiento', base.ppu)}>Ver Alzamiento</Link>
              </div>
            )}
          </FilaCampos>
          {campo('nroSolicitudRnvm', 'Nro.Solicitud RNVM', 15)}
          {casilla('entregaListado', 'Entrega Listado')}
          {fecha('fechaSolicitud', 'Fecha Solicitud')}
          <FilaCampos>
            {casilla('chkRut', 'RUT')}
            {casilla('chkEc', 'EC')}
          </FilaCampos>
          {campo('oficina', 'Oficina', 20)}
          {fecha('fechaIngresoRnvm', 'Fecha Ingreso RNVM')}
          {campo('nroValija', 'Nº Valija', 8)}
          {casilla('entregaValija', 'Entrega Valija')}
          {fecha('fechaEntregaValija', 'Fecha Entrega Valija')}
          {campo('ejecutivo', 'Ejecutivo', 100)}
          {campo('sucursal', 'Sucursal', 100)}
        </GrupoCampos>

        <div className={styles.columnas}>
          <GrupoCampos legend="ALZAMIENTO DE ANOTACION" unaColumna>
            {campo('oficinaSolicitudMt', 'Of. Solicitud MT', 20)}
            {campo('nroSolicitudMt', 'N° Solicitud MT', 15)}
            {fecha('fechaSolicitudMt', 'F. Solicitud MT')}
          </GrupoCampos>
          <GrupoCampos legend="ENTREGA DE ALZAMIENTO" unaColumna>
            {campo('entOficinaSolicitudMt', 'Of. Solicitud A', 49)}
            {campo('entNroSolicitudMt', 'N° Solicitud A', 18)}
            {fecha('entFechaSolicitudMt', 'F. Solicitud A')}
          </GrupoCampos>
        </div>

        <div className={styles.columnas}>
          <GrupoCampos legend="Valores" unaColumna>
            {monto('valorTramita', 'Valor Tramita', montos.tramita)}
            {monto('valorNotaria', 'Valor Notaria', montos.notaria)}
            {monto('valorTransferencia', 'Valor Transferencia', montos.transferencia)}
            {monto('valorCav', 'Valor CAV', montos.cav)}
            {monto('valorDespachoCorreo', 'Valor Despacho Correo', montos.despachoCorreo)}
            {casilla('alzamiento', 'Alzamiento', 'Alzamiento')}
            <FilaCampos>
              {casilla('chkF88', 'F88')}
              {campo('valorF88', 'Valor', 10)}
            </FilaCampos>
          </GrupoCampos>
          <GrupoCampos legend="Documentos" unaColumna>
            {casilla('solicitudTransferencia', 'Solicitud de Transferencia')}
            {casilla('solicitudAlzamiento', 'Solicitud de Alzamiento')}
            {casilla('facturaTransferencia', 'Factura de Transferencia')}
            {casilla('certificadoAnotaciones', 'Certificado de anotaciones')}
            {casilla('pagoF23Tgr', 'Pago F23 TGR')}
            {casilla('boletaNotaria', 'Boleta notaria')}
            {casilla('fotocopiaRutBanco', 'Fotocopia RUT Banco')}
            {casilla('certificadoCombustibles', 'Certificado Combustibles')}
            {casilla('certificadoLeasing', 'Certificado de Leasing')}
            {casilla('cesionDerechos', 'Cesion de derechos')}
            {casilla('detalleValores', 'Detalle Valores')}
            {casilla('padron', 'Padron')}
            {casilla('compraVenta', 'CompraVenta')}
            {casilla('ordenJudicial', 'Orden Judicial')}
          </GrupoCampos>
        </div>

        <div className={styles.columnas}>
          <GrupoCampos legend="DATOS VEHÍCULO" unaColumna>
            {lista('tipoVehiculoId', 'Tipo Vehículo', catalogos.tiposVehiculo, 'tiposVehiculo')}
            {lista('marcaId', 'Marca', catalogos.marcas, 'marcas')}
            <CampoLista
              lista="modelos"
              marcaId={aNumero(marcaId)}
              control={control}
              name="modeloId"
              label="Modelo"
              options={opcionesModelo}
              searchable
              loading={modelos.isFetching}
              {...editable}
            />
            {campo('color', 'Color', 25)}
            {campo('anoFabricacion', 'Año Fabricación', 4)}
            {campo('nroMotor', 'Nro.Motor', 50)}
            {campo('nroChasis', 'Nro.Chasis', 50)}
            {campo('nroSerieVin', 'Nro.Serie/VIN', 50)}
          </GrupoCampos>
          <GrupoCampos legend="DESCRIPCIÓN DE LOS DOCUMENTOS RECIBIDOS" unaColumna>
            {lista('tipoDocumentoId', 'Tipo Documento', catalogos.tiposDocumento, 'tiposDocumento')}
            {campo('nroDocumento', 'N° Documento', 15)}
            {campo('lugarDocumento', 'Lugar Documento', 25)}
            {fecha('fechaDocumento', 'Fecha Documento')}
            {campo('emisorDocumento', 'Emisor Documento', 50)}
            {rut('rutEmisor', 'RUT Emisor', 12)}
          </GrupoCampos>
        </div>

        <GrupoCampos legend="PRE-TRANSFERENCIA">
          {campo('precioVenta', 'Precio Venta', 15)}
          {campo('impuestoTgr', 'Impuesto TGR', 15)}
          <CampoTexto
            control={control}
            name="avaluoFiscal"
            label="Avaluo Fiscal"
            maxLength={15}
            onBlur={alSalirDeAvaluo}
            {...editable}
          />
          <CampoPdf label="Pdf" enlace={archivos.data?.pdf} />
          {casilla('avisoCav', 'Aviso CAV')}
          <CampoTexto
            control={control}
            name="derechoMunicipal"
            label="Derecho Municipal"
            maxLength={15}
            help="Tasa 1.5 %: se calcula al salir de Avaluo Fiscal"
            {...editable}
          />
          {lista('notarioId', 'Notario', catalogos.notarios, 'notarios')}
          {casilla('limitaciones', 'Limitaciones', 'SI')}
          {casilla('zonaFranca', 'Zona Franca', 'SI')}
          {casilla('meraTenencia', 'Mera Tenencia', 'SI')}
          {casilla('rechazoPrimera', 'Rechazo Primera', 'SI')}
          {casilla('multas', 'Multas', 'SI')}
          <CampoTexto
            control={control}
            name="propietarioActual"
            label="Propietario Actual"
            maxLength={50}
            help="Al cambiarlo, reemplaza el RUT del propietario actual y vacía sus datos"
            {...editable}
          />
        </GrupoCampos>

        <div className={styles.columnas}>
          <GrupoCampos legend="DATOS PROPIETARIO ACTUAL" unaColumna>
            {rut('rutPropietarioActual', 'RUT')}
            {campo('razonSocialPropietarioActual', 'Razón Social / Nombres', 255)}
            {campo('direccionPropietarioActual', 'Calle', 255)}
            {campo('nroDireccionPropietarioActual', 'Numero', 5)}
            {campo('complementoPropietarioActual', 'Complemento', 50)}
            {campo('comunaPropietarioActual', 'Comuna', 60)}
            {campo('ciudadPropietarioActual', 'Ciudad', 60)}
          </GrupoCampos>
          <GrupoCampos legend="DATOS ADQUIRENTE / NUEVO PROPIETARIO" unaColumna>
            <FilaCampos>
              {rut('rutAdquirente', 'RUT Adquirente')}
              {botonRut('rutAdquirente', 'Buscar la dirección del RUT Adquirente')}
            </FilaCampos>
            {campo('razonSocialAdquirente', 'Razón Social/Nombres', 255)}
            {campo('direccionAdquirente', 'Calle', 255)}
            {campo('nroDireccionAdquirente', 'Numero', 5)}
            {campo('complementoAdquirente', 'Complemento', 50)}
            {campo('comunaAdquirente', 'Comuna', 60)}
            {campo('ciudadAdquirente', 'Ciudad', 60)}
            {campo('contacto', 'Contacto', 128)}
            {campo('telefonoContacto', 'Teléfono Contacto', 15)}
            {campo('emailContacto', 'EMail Contacto', 128)}
          </GrupoCampos>
        </div>

        <GrupoCampos legend="Despacho Correo">
          {casilla('solicitaDespacho', 'Solicita Despacho')}
          {casilla('imprimirParaDespacho', 'Imprimir para Entrega')}
          {campo('codigoDespachoCorreo', 'Código Despacho Correo', 40)}
          {casilla('estadoEntrega', 'Estado Entrega', 'Entrega Efectuada')}
          <CampoPdf label="PDF Entrega" enlace={archivos.data?.pdfEntrega} />
          {lista('observacionCorreoId', 'Observaciones', catalogos.observacionesCorreo)}
          <CampoTexto control={control} name="fechaEntrega" label="Fecha Entrega" readOnly />
        </GrupoCampos>
      </form>

      <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
    </>
  );
}
