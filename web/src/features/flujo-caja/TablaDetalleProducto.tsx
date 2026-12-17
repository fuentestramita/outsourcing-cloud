import { Table, type TableColumnsType } from 'antd';
import { useId } from 'react';
import { formatoNumero } from '../../shared/lib/numero';
import styles from './flujo-caja.module.css';
import type { FilaProducto, TablaProducto } from './schemas';

/** Detail of one product per client and month (Primera Inscripción, Transferencia…). */
export function TablaDetalleProducto({ tabla }: { tabla: TablaProducto }) {
  const tituloId = useId();
  const columnas: TableColumnsType<FilaProducto> = [
    { title: '#', dataIndex: 'numero', width: 48, className: styles.identificador },
    { title: 'Cliente', dataIndex: 'cliente' },
    { title: 'Mes', dataIndex: 'mes', align: 'center', width: 56 },
    ...tabla.columnas.map((c) => ({
      title: c.titulo,
      key: c.clave,
      align: 'right' as const,
      render: (_: unknown, fila: FilaProducto) =>
        formatoNumero(fila.valores[c.clave] ?? 0, c.decimales),
    })),
  ];
  const ultima = 3 + tabla.columnas.length;

  return (
    <section aria-labelledby={tituloId} className={styles.seccion}>
      <h2 id={tituloId} className={styles.subtitulo}>
        {tabla.titulo}
      </h2>
      <Table<FilaProducto>
        className={styles.tabla}
        rowKey="numero"
        size="small"
        bordered
        columns={columnas}
        dataSource={tabla.filas}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'Sin registros en el período.' }}
        summary={() => (
          <Table.Summary>
            <Table.Summary.Row className={styles.filaTotal}>
              <Table.Summary.Cell index={0} colSpan={3}>
                Total
              </Table.Summary.Cell>
              {tabla.columnas.map((c, i) => (
                <Table.Summary.Cell key={c.clave} index={i + 3} align="right">
                  {formatoNumero(tabla.totales[c.clave] ?? 0)}
                </Table.Summary.Cell>
              ))}
            </Table.Summary.Row>
            <Table.Summary.Row className={styles.filaTotal}>
              <Table.Summary.Cell index={0} colSpan={3}>
                Total {tabla.titulo}
              </Table.Summary.Cell>
              <Table.Summary.Cell index={3} colSpan={ultima - 3} align="right">
                {formatoNumero(tabla.total)}
              </Table.Summary.Cell>
            </Table.Summary.Row>
          </Table.Summary>
        )}
      />
    </section>
  );
}
