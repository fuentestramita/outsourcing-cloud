import { LogoutOutlined, SaveOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { App, Button } from 'antd';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { useAtajos } from '../../../shared/hooks/use-atajos';
import { aplicarErroresApi } from '../../../shared/lib/form-errors';
import { CampoTexto, GrupoCampos, useEnterAsTab } from '../../../shared/ui/form';
import { BarraAcciones, EncabezadoPantalla } from '../../../shared/ui/pantalla';
import { useStatus } from '../../../shared/ui/status/use-status';
import { cambiarClave } from '../api/auth-api';
import { CLAVE_MAXIMO, cambioClaveSchema, type CambioClaveForm } from '../schemas';

const CAMBIADA = 'La clave se ha cambiado correctamente.';

/** Cambio de Clave (CambioClave.asp) of the connected user. */
export default function CambioClavePage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const { setStatus } = useStatus();
  const onKeyDown = useEnterAsTab();
  const formId = useId();
  const cambio = useMutation({ mutationFn: cambiarClave });

  const { control, handleSubmit, setError } = useForm<CambioClaveForm>({
    resolver: zodResolver(cambioClaveSchema),
    defaultValues: { claveActual: '', claveNueva: '', confirmacion: '' },
  });

  const salir = () => void navigate('/');

  const onSubmit = handleSubmit(({ claveActual, claveNueva }) => {
    cambio.mutate(
      { claveActual, claveNueva },
      {
        onSuccess: () => {
          setStatus(CAMBIADA);
          void message.success(CAMBIADA);
          salir();
        },
        onError: (error) => {
          const colocados = aplicarErroresApi(error, setError, ['claveActual', 'claveNueva']);
          setStatus(colocados > 0 ? '1 error de validación' : error.message, 'error');
          if (colocados === 0) void message.error(error.message);
        },
      },
    );
  });

  useAtajos({ 'Ctrl+G': () => void onSubmit(), Escape: salir });

  const acciones = (
    <>
      <Button
        type="primary"
        htmlType="submit"
        form={formId}
        icon={<SaveOutlined />}
        loading={cambio.isPending}
      >
        Guardar (Ctrl+G)
      </Button>
      <Button icon={<LogoutOutlined />} onClick={salir}>
        Salir (Esc)
      </Button>
    </>
  );

  const clave = (
    name: keyof CambioClaveForm,
    label: string,
    autoComplete: string,
    help?: string,
  ) => (
    <CampoTexto
      control={control}
      name={name}
      label={label}
      type="password"
      required
      maxLength={CLAVE_MAXIMO}
      autoComplete={autoComplete}
      {...(help ? { help } : {})}
    />
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Cambio de Clave"
        ayuda="Cambia la clave con que ingresa a este sistema. Los campos marcados con * son obligatorios."
        acciones={acciones}
      />
      <form id={formId} onSubmit={(event) => void onSubmit(event)} onKeyDown={onKeyDown} noValidate>
        <GrupoCampos legend="Clave" unaColumna>
          {clave('claveActual', 'Clave Antigua', 'current-password')}
          {clave(
            'claveNueva',
            'Clave Nueva',
            'new-password',
            'Mínimo 8 caracteres. Distingue mayúsculas y minúsculas',
          )}
          {clave('confirmacion', 'Confirmar Clave', 'new-password')}
        </GrupoCampos>
      </form>
      <BarraAcciones posicion="inferior">{acciones}</BarraAcciones>
    </>
  );
}
