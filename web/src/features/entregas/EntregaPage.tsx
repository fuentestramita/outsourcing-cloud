import { PrinterOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { App, Button, Table, type TableColumnsType } from 'antd';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useHref } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { HttpError } from '../../shared/lib/http';
import { CampoAreaTexto, CampoTexto, GrupoCampos, useEnterAsTab } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useEntregar, usePendientesEntrega } from './api';
import { ENTREGAS, correlativoHoja, rutaHoja, textoCelda, type ProductoEntrega } from './config';
import styles from './entregas.module.css';
import {
  MAX_OBSERVACIONES,
  formEntregaSchema,
  type FormEntrega,
  type ItemEntrega,
} from './schemas';

/**
 * ENTREGAS (vwListadoEntrega.asp, vwListadoEntregaTR.asp, vwListadoEntregaTRBco.asp and
 * vwListadoEntregaRI.asp): the rows of the active client pending delivery. Printing asks for
 * confirmation, marks the chosen rows as delivered with the correlative and opens the sheet in its
 * own window, as the ASP printed it.
 */
export default function EntregaPage({ producto }: { producto: ProductoEntrega }) {
  const config = ENTREGAS[producto];
  useRegistroDigitacion(config.pantalla);
  const { modal, message } = App.useApp();
  const { setStatus } = useStatus();
  const pendientes = usePendientesEntrega(producto);
  const entregar = useEntregar(producto);
  // null = the ASP default: every row checked.
  const [elegidos, setElegidos] = useState<number[] | null>(null);
  const hrefBase = useHref('/');
  const onKeyDown = useEnterAsTab();

  const items = pendientes.data?.items ?? [];
  const ultimo = pendientes.data?.ultimoCorrelativo ?? 0;
  const ano = pendientes.data?.ano ?? new Date().getFullYear();
  const seleccion = elegidos ?? items.map((i) => i.id);

  const { control, handleSubmit, reset, setError } = useForm<FormEntrega>({
    resolver: zodResolver(formEntregaSchema(ultimo)),
    defaultValues: { correlativo: '', observaciones: '' },
  });

  const columnas: TableColumnsType<ItemEntrega> = [
    { key: 'n', title: '#', width: 48, align: 'right', render: (_, __, i) => i + 1 },
    ...config.columnas.map((c) => ({
      key: c.clave,
      title: c.titulo,
      ...(c.clave === 'ppu' ? { className: styles.identificador } : {}),
      ...(c.tipo === 'monto' ? { align: 'right' as const } : {}),
      render: (_: unknown, item: ItemEntrega) => textoCelda(c, item),
    })),
  ];

  const error = (texto: string) => {
    setStatus(texto, 'error');
    void message.error(texto);
  };

  /** Marks the rows and sends the window opened by the click to the sheet. */
  const marcar = async (datos: FormEntrega, ids: number[]) => {
    // Opened during the click, so the browser does not block it; it waits on a blank page.
    const ventana = window.open('', '_blank', 'popup=yes');
    try {
      const hecha = await entregar.mutateAsync({
        ids,
        correlativo: Number(datos.correlativo),
        observaciones: datos.observaciones,
      });
      const ruta = rutaHoja(producto, hecha.ano, hecha.correlativo).slice(1);
      if (ventana) ventana.location.href = `${hrefBase}${ruta}`;
      const texto = `Entrega ${correlativoHoja(hecha.correlativo)}-${String(hecha.ano)} registrada (${String(ids.length)} fila(s))`;
      setStatus(texto);
      void message.success(texto);
      setElegidos(null);
      reset({ correlativo: '', observaciones: '' });
    } catch (e) {
      ventana?.close();
      if (e instanceof HttpError && e.code === 'CORRELATIVO_INVALIDO') {
        setError('correlativo', { type: 'server', message: e.message });
      }
      error(e instanceof Error ? e.message : 'No se pudo registrar la entrega.');
    }
  };

  const imprimir = handleSubmit((datos) => {
    if (seleccion.length === 0) {
      error('Debe seleccionar al menos 1 fila para imprimir');
      return;
    }
    const ids = seleccion;
    modal.confirm({
      title: 'Imprimir entrega',
      content: `Se marcarán ${String(ids.length)} registro(s) como entregados con el correlativo ${correlativoHoja(Number(datos.correlativo))}-${String(ano)} y se abrirá la hoja para imprimir. Las filas dejan de aparecer en este listado.`,
      okText: 'Marcar e imprimir',
      cancelText: 'Cancelar',
      onOk: () => marcar(datos, ids),
    });
  });

  useAtajos({ 'Ctrl+G': () => void imprimir() });

  const acciones = (
    <Button
      type="primary"
      icon={<PrinterOutlined />}
      onClick={() => void imprimir()}
      loading={entregar.isPending}
      disabled={!pendientes.isSuccess || items.length === 0}
    >
      Imprimir (Ctrl+G)
    </Button>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo={config.titulo}
        ayuda="Documentos del cliente activo pendientes de entrega. Elija las filas, escriba el correlativo y las observaciones e imprima: al imprimir quedan como entregadas. Los campos con * son obligatorios."
        acciones={acciones}
      />

      {pendientes.isError ? (
        <ErrorCarga error={pendientes.error} onReintentar={() => void pendientes.refetch()} />
      ) : (
        <>
          <form onSubmit={(event) => void imprimir(event)} onKeyDown={onKeyDown} noValidate>
            <GrupoCampos legend="Entrega">
              <CampoTexto
                control={control}
                name="correlativo"
                label="Correlativo"
                required
                maxLength={9}
                help={`Debe ser mayor a ${String(ultimo)}, el último de ${String(ano)}.`}
              />
              <CampoAreaTexto
                control={control}
                name="observaciones"
                label="Observaciones"
                maxLength={MAX_OBSERVACIONES}
                rows={3}
              />
              <p className={styles.resumen} aria-live="polite">
                {seleccion.length} de {items.length} fila(s) seleccionada(s)
              </p>
            </GrupoCampos>
          </form>

          <Table<ItemEntrega>
            className={styles.tabla}
            rowKey="id"
            size="small"
            columns={columnas}
            dataSource={items}
            loading={pendientes.isFetching}
            rowSelection={{
              columnTitle: (todas) => (
                <span className={styles.tituloSeleccion}>{todas} Imprimir</span>
              ),
              selectedRowKeys: seleccion,
              onChange: (claves) => {
                setElegidos(claves.map(Number));
              },
              getTitleCheckboxProps: () => ({ 'aria-label': 'Imprimir todas' }),
              getCheckboxProps: (item: ItemEntrega) => ({
                'aria-label': `Imprimir ${item.ppu || `fila ${String(item.id)}`}`,
              }),
            }}
            pagination={false}
            sticky
            scroll={{ x: 1100 }}
            locale={{ emptyText: pendientes.isSuccess ? 'No hay datos para listar' : ' ' }}
          />
        </>
      )}
    </>
  );
}
