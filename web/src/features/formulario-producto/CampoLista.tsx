import { PlusOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { App, Button, Modal } from 'antd';
import { useId, useState, type ComponentProps, type KeyboardEvent } from 'react';
import { useController, useForm, type FieldValues } from 'react-hook-form';
import { z } from 'zod';
import { aplicarErroresApi } from '../../shared/lib/form-errors';
import { request } from '../../shared/lib/http';
import { CampoSelect, CampoTexto } from '../../shared/ui/form';

/** Lists that can grow from a form (the same names as the API). */
export type Lista =
  | 'estados'
  | 'observacionesEntrega'
  | 'tiposVehiculo'
  | 'marcas'
  | 'modelos'
  | 'unidadesCarga'
  | 'combustibles'
  | 'unidadesPotencia'
  | 'carrocerias'
  | 'tiposDocumento'
  | 'naturalezas'
  | 'notarios'
  | 'ciudades'
  | 'titulos'
  | 'calidades'
  | 'valorTramita'
  | 'valorNotaria'
  | 'valorAnotacion'
  | 'valorTransferencia'
  | 'valorCav'
  | 'valorDespachoCorreo';

const nuevoSchema = z.object({
  valor: z.string().trim().min(1, 'Ingrese un texto').max(128, 'Máximo 128 caracteres'),
});
const agregadoSchema = z.object({ valor: z.string() });

interface AgregarProps {
  lista: Lista;
  label: string;
  marcaId: number | null;
  onAgregado: (valor: string) => void;
  onCerrar: () => void;
}

function AgregarItem({ lista, label, marcaId, onAgregado, onCerrar }: AgregarProps) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const formId = useId();
  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(nuevoSchema),
    defaultValues: { valor: '' },
  });

  const enviar = handleSubmit(async ({ valor }) => {
    try {
      const agregado = await request(`/listas/${lista}`, agregadoSchema, {
        method: 'POST',
        body: { valor, ...(marcaId === null ? {} : { marcaId }) },
      });
      // Every form shares these lists; waits for the open one so that the new item has its text.
      await queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[1] === 'catalogos' || queryKey[1] === 'modelos',
      });
      onAgregado(agregado.valor);
      void message.success(`"${valor}" se agregó a ${label}`);
      onCerrar();
    } catch (error) {
      if (!aplicarErroresApi(error, setError, ['valor'])) {
        setError('valor', {
          message: error instanceof Error ? error.message : 'No se pudo agregar',
        });
      }
    }
  });

  // React events cross the portal up to the product form: Enter and Ctrl+G must not reach it.
  // Escape goes on, the dialog closes with it.
  const aislar = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') event.stopPropagation();
  };

  return (
    <Modal
      open
      title={`Agregar a ${label}`}
      okText="Agregar"
      cancelText="Cancelar"
      okButtonProps={{ htmlType: 'submit', form: formId }}
      confirmLoading={formState.isSubmitting}
      onCancel={onCerrar}
    >
      <form
        id={formId}
        noValidate
        onKeyDown={aislar}
        onSubmit={(event) => {
          event.stopPropagation();
          void enviar(event);
        }}
      >
        <CampoTexto
          control={control}
          name="valor"
          label="Texto"
          maxLength={128}
          autoFocus
          required
        />
      </form>
    </Modal>
  );
}

type CampoListaProps<T extends FieldValues> = Omit<
  ComponentProps<typeof CampoSelect<T, string>>,
  'accion'
> & {
  lista: Lista;
  /** For modelos: the chosen make; without it nothing can be added. */
  marcaId?: number | null;
};

/** List of a product form with the button that adds an item to it (the "?" of the ASP). */
export function CampoLista<T extends FieldValues>({
  lista,
  marcaId = null,
  ...props
}: CampoListaProps<T>) {
  const [abierto, setAbierto] = useState(false);
  const { field } = useController({ control: props.control, name: props.name });

  return (
    <>
      <CampoSelect
        {...props}
        accion={
          <Button
            icon={<PlusOutlined />}
            aria-label={`Agregar a ${props.label}`}
            title={`Agregar a ${props.label}`}
            disabled={lista === 'modelos' && marcaId === null}
            onClick={() => {
              setAbierto(true);
            }}
          />
        }
      />
      {abierto && (
        <AgregarItem
          lista={lista}
          label={props.label}
          marcaId={marcaId}
          onAgregado={field.onChange}
          onCerrar={() => {
            setAbierto(false);
          }}
        />
      )}
    </>
  );
}
