import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Table, type TableColumnsType } from 'antd';
import { useId } from 'react';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { deMiles, formatearMiles, formatoNumero } from '../../shared/lib/numero';
import { MESES } from '../../shared/lib/periodo';
import { CeldaNumero, useEnterAsTab } from '../../shared/ui/form';
import { BarraAcciones, ErrorCarga } from '../../shared/ui/pantalla';
import { useCostos, useGrabarCostos } from './api';
import styles from './flujo-caja.module.css';
import { costosFormSchema, type CostoAdicional, type CostosForm } from './schemas';

const aFormulario = (costos: CostoAdicional[]): CostosForm => ({
  costos: costos.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    montos: c.montos.map((m) => formatearMiles(String(m))),
  })),
});

interface FilaCosto {
  indice: number;
  nombre: string;
}

function Totales({ control }: { control: Control<CostosForm> }) {
  const costos = useWatch({ control, name: 'costos' });
  const totales = MESES.map((_, mes) =>
    costos.reduce((total, c) => total + deMiles(c.montos[mes] ?? ''), 0),
  );
  const anual = totales.reduce((a, b) => a + b, 0);
  return (
    <Table.Summary>
      <Table.Summary.Row className={styles.filaTotal}>
        <Table.Summary.Cell index={0}>Total</Table.Summary.Cell>
        {totales.map((t, i) => (
          <Table.Summary.Cell key={i} index={i + 1} align="right">
            {formatoNumero(t)}
          </Table.Summary.Cell>
        ))}
      </Table.Summary.Row>
      <Table.Summary.Row className={styles.filaTotal}>
        <Table.Summary.Cell index={0}>Total Anual</Table.Summary.Cell>
        <Table.Summary.Cell index={1} colSpan={MESES.length} align="center">
          {formatoNumero(anual)}
        </Table.Summary.Cell>
      </Table.Summary.Row>
    </Table.Summary>
  );
}

interface CostosAdicionalesProps {
  ano: number;
  /** id of the form, so the screen's top button and Ctrl+G can submit it. */
  formId: string;
  puedeEditar: boolean;
}

/** "Costos Adicionales": monthly amounts of the year, edited in a grid as the ASP. */
export function CostosAdicionales({ ano, formId, puedeEditar }: CostosAdicionalesProps) {
  const tituloId = useId();
  const { message } = App.useApp();
  const costos = useCostos(ano);
  const grabar = useGrabarCostos();
  const enterAsTab = useEnterAsTab();
  const { control, handleSubmit } = useForm<CostosForm>({
    resolver: zodResolver(costosFormSchema),
    values: aFormulario(costos.data?.costos ?? []),
  });

  const guardar = handleSubmit(async (form) => {
    try {
      const { grabados } = await grabar.mutateAsync({
        ano,
        costos: form.costos.map((c) => ({ id: c.id, montos: c.montos.map(deMiles) })),
      });
      void message.success(
        grabados === 0
          ? 'No hay cambios que grabar'
          : `Costos mensuales de ${String(ano)} grabados`,
      );
    } catch (error) {
      void message.error(error instanceof Error ? error.message : 'No se pudo grabar');
    }
  });

  const columnas: TableColumnsType<FilaCosto> = [
    { title: 'Mes', dataIndex: 'nombre', fixed: 'left', className: styles.identificador },
    ...MESES.map((nombreMes, mes) => ({
      title: nombreMes,
      key: nombreMes,
      render: (_: unknown, fila: FilaCosto) => (
        <CeldaNumero
          control={control}
          name={`costos.${fila.indice}.montos.${mes}`}
          label={`${fila.nombre}, ${nombreMes}`}
          readOnly={!puedeEditar}
        />
      ),
    })),
  ];

  return (
    <section aria-labelledby={tituloId} className={styles.seccion}>
      <h2 id={tituloId} className={styles.subtitulo}>
        Costos Adicionales {ano}
      </h2>
      {costos.isError ? (
        <ErrorCarga error={costos.error} onReintentar={() => void costos.refetch()} />
      ) : (
        <form
          id={formId}
          onSubmit={(event) => void guardar(event)}
          onKeyDown={enterAsTab}
          noValidate
        >
          <Table<FilaCosto>
            className={styles.tabla}
            rowKey="indice"
            size="small"
            bordered
            columns={columnas}
            dataSource={(costos.data?.costos ?? []).map((c, indice) => ({
              indice,
              nombre: c.nombre,
            }))}
            loading={costos.isFetching}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'No hay costos adicionales definidos.' }}
            summary={() => <Totales control={control} />}
          />
          {puedeEditar && (
            <BarraAcciones posicion="inferior">
              <Button type="primary" htmlType="submit" loading={grabar.isPending}>
                Grabar Costos Mensuales (Ctrl+G)
              </Button>
            </BarraAcciones>
          )}
        </form>
      )}
    </section>
  );
}
