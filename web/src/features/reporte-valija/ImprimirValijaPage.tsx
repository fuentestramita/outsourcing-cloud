import { useEffect } from 'react';
import { HttpError } from '../../shared/lib/http';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useReporteValija } from './api';
import styles from './reporte-valija.module.css';
import { COLUMNAS_VALIJA } from './schemas';

function mensajeError(error: Error) {
  if (error instanceof HttpError && error.code === 'CLIENTE_REQUERIDO') {
    return 'Debe seleccionar un cliente en Inicio antes de imprimir.';
  }
  return error instanceof HttpError && error.status < 500
    ? error.message
    : 'No se pudieron cargar los datos.';
}

/**
 * Print view of Reporte Valija (lstReporteValijaPrint.asp): outside the common layout, only the
 * list on a white page, and the browser's print dialog as soon as the rows are there.
 */
export default function ImprimirValijaPage() {
  useRegistroDigitacion('reporteValija');
  const lista = useReporteValija();
  const filas = lista.data?.items;

  useEffect(() => {
    if (filas && filas.length > 0) window.print();
  }, [filas]);

  let contenido;
  if (lista.isPending) {
    contenido = (
      <p className={styles.mensajeImpresion} role="status">
        Cargando…
      </p>
    );
  } else if (lista.isError) {
    contenido = (
      <p className={styles.mensajeImpresion} role="alert">
        {mensajeError(lista.error)}
      </p>
    );
  } else if (lista.data.items.length === 0) {
    contenido = (
      <p className={styles.mensajeImpresion} role="status">
        No hay primeras inscripciones digitadas en las últimas 24 horas.
      </p>
    );
  } else {
    contenido = (
      <table className={styles.tablaImpresion}>
        <thead>
          <tr>
            <th scope="col">#</th>
            {COLUMNAS_VALIJA.map(({ clave, titulo }) => (
              <th key={clave} scope="col">
                {titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lista.data.items.map((fila, i) => (
            <tr key={fila.id}>
              <td>{i + 1}</td>
              {COLUMNAS_VALIJA.map(({ clave }) => (
                <td key={clave}>{fila[clave]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <main className={styles.hojaImpresion}>
      <h1 className={styles.oculto}>Reporte valija</h1>
      {contenido}
    </main>
  );
}
