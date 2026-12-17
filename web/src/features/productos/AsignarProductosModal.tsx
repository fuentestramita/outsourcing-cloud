import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Modal } from 'antd';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { opcionesAno } from '../../shared/lib/periodo';
import {
  CampoCasilla,
  CampoSelect,
  CampoTexto,
  GrupoCampos,
  type Opcion,
} from '../../shared/ui/form';
import { useStatus } from '../../shared/ui/status/use-status';
import styles from './productos.module.css';
import { asignacionSchema, asignacionVacia, MANTENER, TODOS, type Asignacion } from './schemas';

interface Props {
  /** Rows of the list with the applied filters: all of them are updated. */
  registros: number;
  /** Product of the applied filter: "Asignar Fecha Anotación" is only for Mera Tenencia. */
  producto: string | undefined;
  estados: Opcion<string>[];
  abierto: boolean;
  onCerrar: () => void;
  asignar: (datos: Asignacion) => Promise<{ asignados: number }>;
}

/** As the ASP: "-- Mantener --", next year down to 2008, and "Todos". */
const opcionesAnoFiltro = () => {
  const siguiente = String(new Date().getFullYear() + 1);
  return [
    { value: MANTENER, label: '-- Mantener --' },
    { value: siguiente, label: siguiente },
    ...opcionesAno(),
    { value: TODOS, label: 'Todos' },
  ];
};

/** "Asignar automáticamente a rangos seleccionados" of lstProductos.asp. */
export function AsignarProductosModal({
  registros,
  producto,
  estados,
  abierto,
  onCerrar,
  asignar,
}: Props) {
  const formId = useId();
  const { message } = App.useApp();
  const { setStatus } = useStatus();
  const { control, handleSubmit, reset, formState } = useForm<Asignacion>({
    resolver: zodResolver(asignacionSchema),
    defaultValues: asignacionVacia,
  });

  const cerrar = () => {
    reset(asignacionVacia);
    onCerrar();
  };

  const enviar = handleSubmit(async (datos) => {
    try {
      const { asignados } = await asignar(datos);
      const texto = `Se actualizaron ${String(asignados)} registro(s)`;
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
      title="Asignar automáticamente"
      open={abierto}
      onCancel={cerrar}
      destroyOnHidden
      width={640}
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
        Con el filtro actual se modificarán <strong>{registros} registros</strong>, no solo la
        página visible. Solo se cambia lo que marque o escriba; Origen y Observaciones se asignan
        solo a los registros que no los tienen.
      </p>
      <form id={formId} onSubmit={(event) => void enviar(event)} noValidate>
        <GrupoCampos legend="Datos a asignar" unaColumna>
          <CampoCasilla
            control={control}
            name="fechaIngresoRnvm"
            label="Fecha Ingreso RNVM"
            texto="Asignar la fecha de hoy"
          />
          {producto === 'M' && (
            <CampoCasilla
              control={control}
              name="fechaAnotacion"
              label="Fecha Anotación"
              texto="Asignar la fecha de hoy"
            />
          )}
          <CampoSelect
            control={control}
            name="anoFiltro"
            label="Año Filtro"
            options={opcionesAnoFiltro()}
          />
          <CampoTexto control={control} name="origen" label="Origen" maxLength={20} />
          <CampoCasilla control={control} name="asignaFolio" label="Folio" texto="Asignar folio" />
          <CampoTexto
            control={control}
            name="folio"
            label="N° Folio"
            maxLength={16}
            help="Si marca Folio y lo deja vacío, se borra el folio."
          />
          <CampoCasilla
            control={control}
            name="asignaOficina"
            label="Oficina"
            texto="Asignar oficina"
          />
          <CampoTexto control={control} name="oficina" label="Nombre oficina" maxLength={50} />
          <CampoTexto control={control} name="observaciones" label="Observaciones" maxLength={20} />
          <CampoCasilla control={control} name="reenviarLimbo" label="Reenviar Limbo" />
          <CampoTexto
            control={control}
            name="correlativoEntrega"
            label="Correlativo Entrega"
            maxLength={9}
          />
          <CampoCasilla control={control} name="enviarRegistro" label="Enviar al registro" />
          <CampoSelect
            control={control}
            name="estado"
            label="Estado RNVM"
            options={[{ value: '', label: '-- Seleccione --' }, ...estados]}
            searchable
          />
          <CampoTexto control={control} name="claveCorreo" label="Código Correo" maxLength={20} />
          <CampoTexto control={control} name="sla" label="SLA" maxLength={10} />
        </GrupoCampos>
      </form>
    </Modal>
  );
}
