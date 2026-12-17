import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Modal } from 'antd';
import { useId } from 'react';
import { useForm, type Control, type DefaultValues, type FieldValues } from 'react-hook-form';
import type { ZodType } from 'zod';
import { CampoFecha, CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { useStatus } from '../../shared/ui/status/use-status';
import styles from './control-pagos.module.css';
import { cobroSchema, reembolsoSchema, type Cobro, type Reembolso } from './schemas';

interface AsignarProps<T extends FieldValues> {
  titulo: string;
  /** Rows of the list with the applied filters: all of them are updated. */
  registros: number;
  abierto: boolean;
  onCerrar: () => void;
  asignar: (datos: T) => Promise<{ asignados: number }>;
}

interface ModalProps<T extends FieldValues> extends AsignarProps<T> {
  schema: ZodType<T, T>;
  vacio: DefaultValues<T>;
  campos: (control: Control<T>) => React.ReactNode;
}

function AsignarPagoModal<T extends FieldValues>({
  titulo,
  registros,
  abierto,
  onCerrar,
  asignar,
  schema,
  vacio,
  campos,
}: ModalProps<T>) {
  const formId = useId();
  const { message } = App.useApp();
  const { setStatus } = useStatus();
  const { control, handleSubmit, reset, formState } = useForm<T>({
    resolver: zodResolver(schema),
    defaultValues: vacio,
  });

  const cerrar = () => {
    reset(vacio);
    onCerrar();
  };

  const enviar = handleSubmit(async (datos) => {
    try {
      const { asignados } = await asignar(datos);
      const texto = `${titulo}: ${String(asignados)} registro(s) actualizados`;
      setStatus(texto);
      void message.success(texto);
      cerrar();
    } catch (error) {
      const texto = error instanceof Error ? error.message : 'No se pudo asignar';
      setStatus(texto, 'error');
      void message.error(texto);
    }
  });

  return (
    <Modal
      title={titulo}
      open={abierto}
      onCancel={cerrar}
      destroyOnHidden
      footer={[
        <Button key="cancelar" onClick={cerrar}>
          Cancelar
        </Button>,
        <Button
          key="asignar"
          type="primary"
          htmlType="submit"
          form={formId}
          loading={formState.isSubmitting}
        >
          Asignar a {registros} registro(s)
        </Button>,
      ]}
    >
      <p className={styles.aviso} role="note">
        Se asignará a <strong>los {registros} registros del listado</strong> con los filtros
        aplicados, no solo a la página visible, y reemplaza los datos que ya tengan.
      </p>
      <form id={formId} onSubmit={(event) => void enviar(event)} noValidate>
        <GrupoCampos legend="Datos a asignar" unaColumna>
          {campos(control)}
        </GrupoCampos>
      </form>
    </Modal>
  );
}

const reembolsoVacio: Reembolso = {
  nroDocto: '',
  periodoEntrega: '',
  fechaDeposito: '',
  monto: '',
};

/** "Asignar reembolso de gastos" of lstControlPagos.asp. */
export function AsignarReembolsoModal(props: Omit<AsignarProps<Reembolso>, 'titulo'>) {
  return (
    <AsignarPagoModal<Reembolso>
      {...props}
      titulo="Asignar reembolso de gastos"
      schema={reembolsoSchema}
      vacio={reembolsoVacio}
      campos={(control) => (
        <>
          <CampoTexto control={control} name="nroDocto" label="N° documento" maxLength={10} />
          <CampoTexto
            control={control}
            name="periodoEntrega"
            label="Período / entrega"
            maxLength={20}
          />
          <CampoFecha control={control} name="fechaDeposito" label="Fecha depósito" />
          <CampoTexto control={control} name="monto" label="Monto" maxLength={13} />
        </>
      )}
    />
  );
}

const cobroVacio: Cobro = {
  nroFactura: '',
  periodoEntrega: '',
  nroDoctoPago: '',
  fechaDeposito: '',
  monto: '',
};

/** "Asignar cobro de servicios" of lstControlPagos.asp. */
export function AsignarCobroModal(props: Omit<AsignarProps<Cobro>, 'titulo'>) {
  return (
    <AsignarPagoModal<Cobro>
      {...props}
      titulo="Asignar cobro de servicios"
      schema={cobroSchema}
      vacio={cobroVacio}
      campos={(control) => (
        <>
          <CampoTexto control={control} name="nroFactura" label="N° factura" maxLength={10} />
          <CampoTexto
            control={control}
            name="periodoEntrega"
            label="Período / entrega"
            maxLength={10}
          />
          <CampoTexto
            control={control}
            name="nroDoctoPago"
            label="N° documento pago"
            maxLength={10}
          />
          <CampoFecha control={control} name="fechaDeposito" label="Fecha depósito" />
          <CampoTexto control={control} name="monto" label="Monto" maxLength={13} />
        </>
      )}
    />
  );
}
