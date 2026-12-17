import { Table, type TableColumnsType } from 'antd';
import { nombreMes } from '../../shared/lib/periodo';
import { formatoNumero } from '../../shared/lib/numero';
import { COLUMNAS, TITULO_TABLA } from './columnas';
import styles from './reporte-gestion.module.css';
import type { Conteos, SeccionGestion } from './schemas';

interface Fila {
  key: string;
  nombre: string;
  conteos: Conteos;
  detalle: boolean;
}

/** A month per row; Transferencia adds "A Banco" and "A Cliente" under each month, as the ASP. */
function filasDe(seccion: SeccionGestion): Fila[] {
  return seccion.meses.flatMap(({ mes, conteos, detalle }) => [
    { key: String(mes), nombre: nombreMes(mes), conteos, detalle: false },
    ...(detalle
      ? [
          { key: `${String(mes)}-b`, nombre: 'A Banco', conteos: detalle.aBanco, detalle: true },
          {
            key: `${String(mes)}-c`,
            nombre: 'A Cliente',
            conteos: detalle.aCliente,
            detalle: true,
          },
        ]
      : []),
  ]);
}

function columnasDe(seccion: SeccionGestion): TableColumnsType<Fila> {
  return [
    {
      key: 'nombre',
      title: TITULO_TABLA[seccion.producto],
      render: (_: unknown, fila: Fila) => (
        <span className={fila.detalle ? styles.detalle : styles.identificador}>{fila.nombre}</span>
      ),
    },
    ...COLUMNAS.map(({ clave, titulo }) => ({
      key: clave,
      title: titulo,
      align: 'right' as const,
      render: (_: unknown, fila: Fila) => formatoNumero(fila.conteos[clave]),
    })),
  ];
}

export function TablaGestion({ seccion }: { seccion: SeccionGestion }) {
  return (
    <Table<Fila>
      className={styles.tabla}
      size="small"
      pagination={false}
      columns={columnasDe(seccion)}
      dataSource={filasDe(seccion)}
      scroll={{ x: 640 }}
      summary={() => (
        <Table.Summary.Row className={styles.total}>
          <Table.Summary.Cell index={0}>Total</Table.Summary.Cell>
          {COLUMNAS.map(({ clave }, i) => (
            <Table.Summary.Cell key={clave} index={i + 1} align="right">
              {formatoNumero(seccion.total[clave])}
            </Table.Summary.Cell>
          ))}
        </Table.Summary.Row>
      )}
    />
  );
}
