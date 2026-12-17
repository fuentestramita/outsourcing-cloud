import { Table, type TableColumnsType } from 'antd';
import { useId } from 'react';
import { formatoNumero } from '../../shared/lib/numero';
import { nombreMes } from '../../shared/lib/periodo';
import styles from './flujo-caja.module.css';
import type { ClienteFlujo, Resumen } from './schemas';

type Fila = Resumen['filas'][number];

const celda = (valor: number | null) => (valor === null ? '' : formatoNumero(valor));

interface TablaResumenProps {
  titulo: string;
  resumen: Resumen;
  meses: number[];
  clientes: ClienteFlujo[];
}

/**
 * "Valores Servicio" and "Valores Reembolso": one row per product and one column per month and
 * client, as lstFlujoCaja.asp. A blank cell is a client without records that month.
 */
export function TablaResumen({ titulo, resumen, meses, clientes }: TablaResumenProps) {
  const tituloId = useId();
  const n = clientes.length;

  const columnas: TableColumnsType<Fila> = [
    {
      title: 'Producto',
      dataIndex: 'producto',
      fixed: 'left',
      width: 120,
      className: styles.identificador,
    },
    ...meses.map((mes, i) => ({
      title: nombreMes(mes),
      key: `mes-${String(mes)}`,
      children: clientes.map((c, j) => ({
        title: c.nombre,
        key: `${String(mes)}-${String(c.id)}`,
        align: 'right' as const,
        render: (_: unknown, fila: Fila) => celda(fila.celdas[i * n + j] ?? null),
      })),
    })),
    {
      title: 'Total',
      key: 'total',
      align: 'right',
      className: styles.total,
      render: (_, fila) => formatoNumero(fila.total),
    },
  ];

  return (
    <section aria-labelledby={tituloId} className={styles.seccion}>
      <h2 id={tituloId} className={styles.subtitulo}>
        {titulo}
      </h2>
      <Table<Fila>
        className={styles.tabla}
        rowKey="producto"
        size="small"
        bordered
        columns={columnas}
        dataSource={resumen.filas}
        pagination={false}
        scroll={{ x: 'max-content' }}
        summary={() => (
          <Table.Summary>
            <Table.Summary.Row className={styles.filaTotal}>
              <Table.Summary.Cell index={0}>Total</Table.Summary.Cell>
              {resumen.totales.map((t, i) => (
                <Table.Summary.Cell key={i} index={i + 1} align="right">
                  {celda(t)}
                </Table.Summary.Cell>
              ))}
              <Table.Summary.Cell index={resumen.totales.length + 1} align="right">
                {formatoNumero(resumen.total)}
              </Table.Summary.Cell>
            </Table.Summary.Row>
            <Table.Summary.Row className={styles.filaTotal}>
              <Table.Summary.Cell index={0}>
                <span className="visually-hidden-focusable">Total del mes</span>
              </Table.Summary.Cell>
              {resumen.totalesMes.map((t, i) => (
                <Table.Summary.Cell key={i} index={i * n + 1} colSpan={n} align="center">
                  {formatoNumero(t)}
                </Table.Summary.Cell>
              ))}
              <Table.Summary.Cell index={resumen.totales.length + 1} />
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />
    </section>
  );
}
