import { useEffect } from 'react';
import { useParams } from 'react-router';
import { HttpError } from '../../shared/lib/http';
import { useSesionActiva } from '../auth/sesion-context';
import { useEntrega } from './api';
import {
  ENTREGAS,
  correlativoHoja,
  esProductoEntrega,
  formatoTotal,
  textoCelda,
  type ConfigEntrega,
  type ProductoEntrega,
} from './config';
import styles from './entregas.module.css';
import type { Entrega, ItemEntrega } from './schemas';

function mensajeError(error: Error) {
  if (error instanceof HttpError && error.code === 'CLIENTE_REQUERIDO') {
    return 'Debe seleccionar un cliente en Inicio antes de imprimir.';
  }
  return error instanceof HttpError && error.status < 500
    ? error.message
    : 'No se pudieron cargar los datos.';
}

const sumar = (items: readonly ItemEntrega[], clave: keyof ItemEntrega) =>
  items.reduce((total, item) => total + Number(item[clave]), 0);

/** Rows of the page, completed with blank rows as the ASP printed them. */
function paginas(items: readonly ItemEntrega[], porPagina: number): (ItemEntrega | null)[][] {
  const total = Math.max(1, Math.ceil(items.length / porPagina));
  return Array.from({ length: total }, (_, p) =>
    Array.from({ length: porPagina }, (_, i) => items[p * porPagina + i] ?? null),
  );
}

/** "Total Página" / "Total Final" row: the amounts and, under Observaciones, the bold sum. */
function FilaTotal({
  config,
  items,
  etiqueta,
}: {
  config: ConfigEntrega;
  items: readonly ItemEntrega[];
  etiqueta: string;
}) {
  const { sumaDestacada } = config;
  if (!sumaDestacada) return null;
  const primerMonto = config.columnas.findIndex((c) => c.tipo === 'monto');
  return (
    <tr className={styles.total}>
      <th scope="row" colSpan={primerMonto + 1}>
        {etiqueta}
      </th>
      {config.columnas.slice(primerMonto).map((c) => (
        <td key={c.clave} className={styles.numero}>
          {c.tipo === 'monto' && formatoTotal(sumar(items, c.clave), c.decimales)}
          {c.clave === 'observaciones' && (
            <strong>
              {formatoTotal(
                sumaDestacada.claves.reduce((t, clave) => t + sumar(items, clave), 0),
                sumaDestacada.decimales,
              )}
            </strong>
          )}
        </td>
      ))}
    </tr>
  );
}

function Hoja({ producto, entrega }: { producto: ProductoEntrega; entrega: Entrega }) {
  const config = ENTREGAS[producto];
  const sesion = useSesionActiva();
  const lista = paginas(entrega.items, config.filasPorPagina);

  return (
    <>
      <header className={styles.cabeceraHoja}>
        <div>
          <p className={styles.marca}>tramita</p>
          <p>{config.codigoHoja}</p>
        </div>
        <h1 className={styles.tituloHoja}>
          Entrega Documentos
          <br />
          {config.tituloHoja}
          <span className={styles.codigo}>{config.codigoHoja}</span>
        </h1>
        <p className={styles.version}>VERSION 1</p>
      </header>
      <p>
        <strong>Usuario Conectado :</strong> {sesion.usuario.nombre}
      </p>
      <p className={styles.correlativo}>
        {correlativoHoja(entrega.correlativo)}-{entrega.ano}
      </p>
      <p className={styles.clienteFecha}>
        <span>
          CLIENTE <strong>{(sesion.cliente?.nombre ?? '').toUpperCase()}</strong>
        </span>
        <span>{entrega.fechaEntrega}</span>
      </p>

      {lista.map((filas, p) => {
        const reales = filas.filter((f): f is ItemEntrega => f !== null);
        const ultima = p === lista.length - 1;
        return (
          <section key={p} className={styles.pagina} aria-label={`Página ${String(p + 1)}`}>
            <table className={styles.tablaHoja}>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  {config.columnas.map((c) => (
                    <th key={c.clave} scope="col">
                      {c.titulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((item, i) => (
                  <tr key={item?.id ?? `vacia-${String(i)}`}>
                    <td>{p * config.filasPorPagina + i + 1}</td>
                    {config.columnas.map((c) => (
                      <td key={c.clave}>{item ? textoCelda(c, item) : ' '}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <FilaTotal config={config} items={reales} etiqueta="Total Página" />
                {ultima && (
                  <FilaTotal config={config} items={entrega.items} etiqueta="Total Final" />
                )}
              </tfoot>
            </table>
            <div className={styles.observacionesHoja}>
              <p>
                <strong>Observaciones</strong>
              </p>
              <p className={styles.textoObservaciones}>{entrega.observaciones}</p>
            </div>
            <p className={styles.numeroPagina}>Página : {p + 1}</p>
            <p className={styles.recibe}>Recibe: _____________________________________</p>
            <p className={styles.leyenda}>
              La firma de este documento implica la aceptación total de los documentos y valores
              informados
            </p>
          </section>
        );
      })}
    </>
  );
}

function HojaEntrega({
  producto,
  ano,
  correlativo,
}: {
  producto: ProductoEntrega;
  ano: number;
  correlativo: number;
}) {
  const entrega = useEntrega(producto, ano, correlativo);
  const datos = entrega.data;

  useEffect(() => {
    if (datos) window.print();
  }, [datos]);

  if (entrega.isPending) {
    return (
      <p className={styles.mensajeHoja} role="status">
        Cargando…
      </p>
    );
  }
  if (entrega.isError) {
    return (
      <p className={styles.mensajeHoja} role="alert">
        {mensajeError(entrega.error)}
      </p>
    );
  }
  return <Hoja producto={producto} entrega={entrega.data} />;
}

/**
 * Sheet of a delivery, as the ASP pages printed it after marking the rows: outside the common
 * layout, with page and final totals, the observations, "Recibe" and the legend on each page. It
 * is read back from the database, so the window can be reloaded or printed again.
 */
export default function ImprimirEntregaPage() {
  const { producto, ano, correlativo } = useParams();
  const nAno = Number(ano);
  const nCorrelativo = Number(correlativo);

  return (
    <main className={styles.hoja}>
      {esProductoEntrega(producto) && Number.isInteger(nAno) && Number.isInteger(nCorrelativo) ? (
        <HojaEntrega
          key={`${producto}-${String(nAno)}-${String(nCorrelativo)}`}
          producto={producto}
          ano={nAno}
          correlativo={nCorrelativo}
        />
      ) : (
        <p className={styles.mensajeHoja} role="alert">
          La entrega pedida no es válida.
        </p>
      )}
    </main>
  );
}
