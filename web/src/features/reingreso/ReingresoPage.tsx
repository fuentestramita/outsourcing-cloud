import {
  DeleteOutlined,
  LogoutOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Spin, Table, type TableColumnsType } from 'antd';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';
import type { z } from 'zod';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { formatearFecha } from '../../shared/lib/fecha';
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
  CeldaTexto,
  FilaCampos,
  GrupoCampos,
  useEnterAsTab,
} from '../../shared/ui/form';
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
  reingresoApi,
  useArchivosReingreso,
  useBusquedaReingreso,
  useCatalogosReingreso,
  useEliminarReingreso,
  useGuardarReingreso,
} from './api';
import styles from './reingreso.module.css';
import {
  MAX_RECHAZOS,
  formSchema,
  type Catalogos,
  type DatosReingreso,
  type Reingreso,
  type ReingresoForm,
  type ReingresoFormValido,
} from './schemas';

const CAMPOS = Object.keys(formSchema.shape) as (keyof ReingresoForm)[];

function aFormulario(r: Reingreso | null, ppuNueva: string): ReingresoForm {
  const rechazos = Array.from({ length: MAX_RECHAZOS }, (_, i) => ({
    nroSolicitud: r?.rechazos[i]?.nroSolicitud ?? '',
    fecha: r?.rechazos[i]?.fecha ?? '',
    oficina: r?.rechazos[i]?.oficina ?? '',
  }));
  return {
    anoFiltro: String(r?.anoFiltro ?? new Date().getFullYear()),
    ppu: r?.ppu ?? ppuNueva,
    ppuDv: r?.ppuDv ?? (ppuNueva ? digitoVerificadorPpu(ppuNueva) : ''),
    nroOperacion: r?.nroOperacion ?? '',
    material: r?.material ?? '',
    fechaRecepcionBanco: r?.fechaRecepcionBanco ?? '',
    correlativoEntrega: r?.correlativoEntrega ?? '',
    nroSolicitudRnvm: r?.nroSolicitudRnvm ?? '',
    entregaListado: r?.entregaListado ?? false,
    fechaSolicitudRnvm: r?.fechaSolicitudRnvm ?? '',
    chkRut: r?.chkRut ?? false,
    chkEc: r?.chkEc ?? false,
    oficina: r?.oficina ?? '',
    estadoId: r?.estadoId == null ? '' : String(r.estadoId),
    avisoCav: r?.avisoCav ?? false,
    folio: r?.folio ?? '',
    observacionesLimbo: (r?.observacionesLimbo ?? []).map(String),
    rechazos,
    causaRechazo: r?.causaRechazo ?? '',
    solicitudBanco: r?.solicitudBanco ?? false,
    fechaSolicitudBanco: r?.fechaSolicitudBanco ?? '',
    documentosSolicitados: r?.documentosSolicitados ?? '',
  };
}

function aDatos(f: ReingresoFormValido): DatosReingreso {
  return {
    ppu: f.ppu,
    ppuDv: f.ppuDv.toUpperCase(),
    nroOperacion: f.nroOperacion,
    nroSolicitudRnvm: f.nroSolicitudRnvm,
    entregaListado: f.entregaListado,
    fechaSolicitudRnvm: f.fechaSolicitudRnvm,
    chkRut: f.chkRut,
    chkEc: f.chkEc,
    material: f.material,
    oficina: f.oficina,
    fechaRecepcionBanco: f.fechaRecepcionBanco,
    estadoId: f.estadoId === '' ? null : Number(f.estadoId),
    avisoCav: f.avisoCav,
    correlativoEntrega: f.correlativoEntrega,
    folio: f.folio,
    observacionesLimbo: f.observacionesLimbo.map(Number),
    causaRechazo: f.causaRechazo,
    solicitudBanco: f.solicitudBanco,
    fechaSolicitudBanco: f.fechaSolicitudBanco,
    documentosSolicitados: f.documentosSolicitados,
    anoFiltro: Number(f.anoFiltro),
    // As the ASP: only the rows with a Nro Solicitud are stored.
    rechazos: f.rechazos.filter((r) => r.nroSolicitud !== ''),
  };
}

/**
 * Formulario Reingreso (frmReingreso.asp). /reingreso is a new one; /reingreso?ppu=X searches
 * the plate in the active client and opens it, or starts a new one with it.
 */
export default function ReingresoPage() {
  useRegistroDigitacion('reingreso');
  const [params] = useSearchParams();
  const buscada = ppuSchema.safeParse(params.get('ppu') ?? '');
  const ppu = buscada.success ? buscada.data : null;
  const busqueda = useBusquedaReingreso(ppu);
  const catalogos = useCatalogosReingreso();

  const error = catalogos.error ?? busqueda.error;
  if (error) {
    return (
      <>
        <EncabezadoPantalla titulo="Reingreso" ayuda="No se pudo abrir el formulario." />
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
  const reingreso = ppu === null ? null : (busqueda.data?.reingreso ?? null);
  return (
    <Formulario
      key={`${ppu ?? ''}-${String(busqueda.dataUpdatedAt)}`}
      reingreso={reingreso}
      ppuBuscada={ppu}
      productos={busqueda.data?.productos ?? []}
      catalogos={catalogos.data}
    />
  );
}

interface FormularioProps {
  reingreso: Reingreso | null;
  ppuBuscada: string | null;
  productos: string[];
  catalogos: Catalogos;
}

function Formulario({ reingreso, ppuBuscada, productos, catalogos }: FormularioProps) {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const onKeyDown = useEnterAsTab();
  const formId = useId();
  const ppuActual = reingreso?.ppu ?? null;
  const archivos = useArchivosReingreso(ppuActual);
  const guardar = useGuardarReingreso(ppuActual);
  const eliminar = useEliminarReingreso();

  const soloLectura = !tienePermiso(sesion, 'reingreso.editar');
  const puedeEliminar = ppuActual !== null && tienePermiso(sesion, 'reingreso.eliminar');

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { isDirty },
  } = useForm<ReingresoForm, unknown, ReingresoFormValido>({
    resolver: zodResolver(formSchema),
    defaultValues: aFormulario(reingreso, reingreso ? '' : (ppuBuscada ?? '')),
  });

  const buscarForm = useForm<z.input<typeof busquedaPpuSchema>, unknown, { ppu: string }>({
    resolver: zodResolver(busquedaPpuSchema),
    defaultValues: { ppu: ppuBuscada ?? '' },
  });

  useAvisosBusqueda({
    ppuBuscada,
    encontrado: reingreso !== null,
    idAbierto: reingreso?.id,
    productos,
    mensajeNoExiste: `${NO_EXISTE}. Puede ingresarlo como nuevo.`,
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
    void navigate(rutaFormulario('/reingreso', ppu));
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

  /** Fills the check digit and, in a new one, warns when the plate already has a Reingreso. */
  const alSalirDePatente = (valor: string) => {
    const ppu = ppuSchema.safeParse(valor);
    if (!ppu.success) return;
    const digito = digitoVerificadorPpu(ppu.data);
    if (digito) setValue('ppuDv', digito, { shouldDirty: true });
    if (reingreso || soloLectura) return;
    reingresoApi
      .buscar(ppu.data)
      .then(({ reingreso: existe }) => {
        if (!existe) return;
        void message.warning('PPU ya Existe: se abrió el Reingreso guardado.');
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
          void navigate(rutaFormulario('/reingreso', guardado.ppu), { replace: true });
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
    if (ppuActual === null) return;
    modal.confirm({
      title: '¿Esta seguro de eliminar la información?',
      content: `Se eliminará el Reingreso de la patente ${ppuActual}. Esta acción no se puede deshacer.`,
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () =>
        eliminar.mutateAsync(ppuActual).then(
          () => {
            setStatus('Reingreso eliminado');
            void message.success('Reingreso eliminado');
            abrir(null);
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
    Escape: salir,
  });

  const opcionesEstado = [
    { value: '', label: '-- Seleccione --' },
    ...catalogos.estados.map((e) => ({ value: String(e.id), label: e.nombre })),
  ];
  const opcionesObservaciones = catalogos.observacionesLimbo.map((o) => ({
    value: String(o.id),
    label: o.texto,
  }));

  const editable = { readOnly: soloLectura };

  // Titles of the rechazos table as frmReingreso.asp.
  const columnasRechazos: TableColumnsType<number> = [
    { key: 'n', title: '#', width: 40, render: (_, i) => i + 1 },
    {
      key: 'nro',
      title: 'Nro Solicitud',
      render: (_, i) => (
        <CeldaTexto
          control={control}
          name={`rechazos.${i}.nroSolicitud`}
          label={`Nro Solicitud, rechazo ${String(i + 1)}`}
          maxLength={18}
        />
      ),
    },
    {
      key: 'fecha',
      title: 'Fecha',
      render: (_, i) => (
        <CeldaTexto
          control={control}
          name={`rechazos.${i}.fecha`}
          label={`Fecha, rechazo ${String(i + 1)}`}
          maxLength={10}
          format={formatearFecha}
          placeholder="dd/mm/aaaa"
        />
      ),
    },
    {
      key: 'oficina',
      title: 'Oficina',
      render: (_, i) => (
        <CeldaTexto
          control={control}
          name={`rechazos.${i}.oficina`}
          label={`Oficina, rechazo ${String(i + 1)}`}
          maxLength={1024}
          ancho
        />
      ),
    },
  ];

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
        titulo={reingreso ? 'Reingreso' : 'Nuevo Reingreso'}
        ayuda={
          soloLectura
            ? 'Solo consulta. Busque la patente para ver su Reingreso.'
            : 'Busque la patente para abrir su Reingreso en el cliente activo, o complete los datos para uno nuevo. Los campos marcados con * son obligatorios.'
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
          <GrupoCampos legend="Reingreso" unaColumna>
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
            <CampoTexto
              control={control}
              name="nroOperacion"
              label="N° Contrato / Operación"
              maxLength={15}
              {...editable}
            />
            <CampoTexto
              control={control}
              name="material"
              label="Material"
              maxLength={128}
              {...editable}
            />
            <CampoFecha
              control={control}
              name="fechaRecepcionBanco"
              label="Fecha Recepción Banco"
              {...editable}
            />
            <CampoTexto
              control={control}
              name="correlativoEntrega"
              label="Correlativo Entrega"
              maxLength={9}
              {...editable}
            />
            <CampoPdf label="Pdf" enlace={archivos.data?.pdf} />
          </GrupoCampos>

          <GrupoCampos legend="Solicitud RNVM" unaColumna>
            <CampoTexto
              control={control}
              name="nroSolicitudRnvm"
              label="N° Solicitud"
              maxLength={18}
              {...editable}
            />
            <CampoCasilla
              control={control}
              name="entregaListado"
              label="Entrega Listado"
              {...editable}
            />
            <CampoFecha
              control={control}
              name="fechaSolicitudRnvm"
              label="Fecha Solicitud"
              {...editable}
            />
            <CampoCasilla control={control} name="chkRut" label="RUT" {...editable} />
            <CampoCasilla control={control} name="chkEc" label="EC" {...editable} />
            <CampoTexto
              control={control}
              name="oficina"
              label="Oficina"
              maxLength={50}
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
            <CampoCasilla control={control} name="avisoCav" label="Anular Alerta" {...editable} />
            <CampoTexto control={control} name="folio" label="Folio" maxLength={18} {...editable} />
            <CampoMultiple
              control={control}
              name="observacionesLimbo"
              label="Observaciones Limbo"
              options={opcionesObservaciones}
            />
          </GrupoCampos>
        </div>

        <GrupoCampos legend="Rechazos RNVM" unaColumna>
          <Table<number>
            className={styles.tabla}
            rowKey={(i) => i}
            size="small"
            columns={columnasRechazos}
            dataSource={Array.from({ length: MAX_RECHAZOS }, (_, i) => i)}
            pagination={false}
          />
          <CampoAreaTexto
            control={control}
            name="causaRechazo"
            label="Causa"
            maxLength={128}
            {...editable}
          />
        </GrupoCampos>

        <GrupoCampos legend="Solicitud a Banco" unaColumna>
          <CampoCasilla
            control={control}
            name="solicitudBanco"
            label="Se hizo solicitud a Banco"
            {...editable}
          />
          <CampoFecha
            control={control}
            name="fechaSolicitudBanco"
            label="Fecha Solicitud"
            {...editable}
          />
          <CampoAreaTexto
            control={control}
            name="documentosSolicitados"
            label="Documentos"
            maxLength={2048}
            {...editable}
          />
        </GrupoCampos>
      </form>

      <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
    </>
  );
}
