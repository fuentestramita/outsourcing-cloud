import { LogoutOutlined, SaveOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Spin } from 'antd';
import { useEffect, useId, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { CampoCasillas, CampoSelect, GrupoCampos, useEnterAsTab } from '../../shared/ui/form';
import { BarraAcciones, EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useSesionActiva } from '../auth/sesion-context';
import { tienePermiso } from '../auth/types';
import { useGuardarHorario, useHorarios } from './api';
import {
  aDiasSemana,
  diasMarcados,
  horarioFormSchema,
  opcionesHora,
  OPCIONES_DIAS,
  type Horario,
  type HorarioForm,
} from './schemas';

const TITULO = 'Horarios de Acceso';

/** Route /horarios (horariosUsuarios.asp): days and hours in which each user may work. */
export default function HorariosPage() {
  const horarios = useHorarios();

  if (horarios.isPending) return <Spin aria-label="Cargando" />;
  if (horarios.isError) {
    return (
      <>
        <EncabezadoPantalla titulo={TITULO} ayuda="No se pudieron cargar los usuarios." />
        <ErrorCarga error={horarios.error} onReintentar={() => void horarios.refetch()} />
      </>
    );
  }
  return <Formulario usuarios={horarios.data.items} />;
}

const valoresDe = (horario: Horario): HorarioForm => ({
  usuario: horario.id,
  horaInicio: horario.horaInicio,
  horaFin: horario.horaFin,
  dias: diasMarcados(horario.dias),
});

function Formulario({ usuarios }: { usuarios: Horario[] }) {
  const sesion = useSesionActiva();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  const { setStatus } = useStatus();
  const onKeyDown = useEnterAsTab();
  const formId = useId();
  const guardar = useGuardarHorario();
  const puedeEditar = tienePermiso(sesion, 'horarios.editar');

  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = useForm<HorarioForm>({
    resolver: zodResolver(horarioFormSchema),
    defaultValues: { horaInicio: '', horaFin: '', dias: [] },
  });

  const usuarioId = useWatch({ control, name: 'usuario' });
  const elegido = usuarios.find((u) => u.id === usuarioId);

  // Choosing a user shows their schedule, as cambiaUsuario() in the ASP.
  useEffect(() => {
    if (elegido) reset(valoresDe(elegido));
  }, [elegido, reset]);

  const opcionesUsuario = useMemo(
    () => usuarios.map((u) => ({ value: u.id, label: u.nombre || u.usuario })),
    [usuarios],
  );

  const salir = () => {
    if (!isDirty) {
      void navigate('/');
      return;
    }
    modal.confirm({
      title: '¿Descartar los cambios?',
      content: 'Los cambios que no guardó se perderán.',
      okText: 'Descartar',
      cancelText: 'Seguir editando',
      onOk: () => void navigate('/'),
    });
  };

  const onSubmit = handleSubmit(
    (datos) => {
      guardar.mutate(
        {
          id: datos.usuario,
          datos: {
            horaInicio: datos.horaInicio,
            horaFin: datos.horaFin,
            dias: aDiasSemana(datos.dias),
          },
        },
        {
          onSuccess: () => {
            setStatus('Horario guardado');
            void message.success('Horario guardado');
          },
          onError: (error) => {
            setStatus(error.message, 'error');
            void message.error(error.message);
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

  useAtajos({
    ...(puedeEditar ? { 'Ctrl+G': () => void onSubmit() } : {}),
    Escape: salir,
  });

  // Same buttons above and below the form. Guardar submits the form from either bar (form=).
  const acciones = (
    <>
      {puedeEditar && (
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
      <Button icon={<LogoutOutlined />} onClick={salir}>
        Salir (Esc)
      </Button>
    </>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo={TITULO}
        ayuda="Días y horas en que cada usuario puede ingresar al sistema. Los campos marcados con * son obligatorios."
        acciones={acciones}
      />

      <form id={formId} onSubmit={(event) => void onSubmit(event)} onKeyDown={onKeyDown} noValidate>
        <GrupoCampos legend="Horario" unaColumna>
          <CampoSelect
            control={control}
            name="usuario"
            label="Usuario"
            options={opcionesUsuario}
            required
            searchable
          />
          <CampoCasillas
            control={control}
            name="dias"
            label="Días Acceso"
            options={OPCIONES_DIAS}
            help="Sin días marcados, el usuario no puede ingresar."
          />
          <CampoSelect
            control={control}
            name="horaInicio"
            label="Hora Inicio"
            options={opcionesHora(false, elegido?.horaInicio ?? '')}
            required
          />
          <CampoSelect
            control={control}
            name="horaFin"
            label="Hora Fin"
            options={opcionesHora(true, elegido?.horaFin ?? '')}
            required
          />
        </GrupoCampos>
      </form>

      <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
    </>
  );
}
