import { useEffect } from 'react';
import { useParams } from 'react-router';
import { HttpError } from '../../shared/lib/http';
import { useSesionActiva } from '../auth/sesion-context';
import estilos from '../entregas/entregas.module.css';
import { useHojaEntrega } from './api';
import { esProductoEntrega, type HojaEntrega, type ParametrosHoja } from './schemas';

function mensajeError(error: Error) {
  if (error instanceof HttpError && error.code === 'CLIENTE_REQUERIDO') {
    return 'Debe seleccionar un cliente en Inicio antes de imprimir.';
  }
  return error instanceof HttpError && error.status < 500
    ? error.message
    : 'No se pudieron cargar los datos.';
}

function Hoja({ hoja }: { hoja: HojaEntrega }) {
  const sesion = useSesionActiva();
  return (
    <>
      <header className={estilos.cabeceraHoja}>
        <p className={estilos.marca}>tramita</p>
        <h1 className={estilos.tituloHoja}>
          Entrega Documentos
          <br />
          {hoja.titulo}
        </h1>
      </header>
      <p>
        <strong>Usuario Conectado :</strong> {sesion.usuario.nombre}
      </p>
      <p className={estilos.correlativo}>{hoja.numero}</p>
      <p className={estilos.clienteFecha}>
        <span>
          CLIENTE <strong>{hoja.cliente}</strong>
        </span>
        <span>{hoja.fecha}</span>
      </p>

      {hoja.paginas.map((pagina, p) => (
        <section key={p} className={estilos.pagina} aria-label={`Página ${String(p + 1)}`}>
          <table className={estilos.tablaHoja}>
            <thead>
              <tr>
                {hoja.columnas.map((c) => (
                  <th key={c.titulo} scope="col">
                    {c.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pagina.filas.map((fila) => (
                <tr key={fila[0]}>
                  {fila.map((texto, i) => (
                    <td key={i}>{texto}</td>
                  ))}
                </tr>
              ))}
            </tbody>
            {pagina.totales.length > 0 && (
              <tfoot>
                {pagina.totales.map(({ etiqueta, celdas }) => (
                  <tr key={etiqueta} className={estilos.total}>
                    <th scope="row" colSpan={hoja.columnas.length - celdas.length}>
                      {etiqueta}
                    </th>
                    {celdas.map((texto, i) => (
                      <td key={i} className={estilos.numero}>
                        {/* The last one is the sum of the amounts, in bold as the ASP. */}
                        {i === celdas.length - 1 ? <strong>{texto}</strong> : texto}
                      </td>
                    ))}
                  </tr>
                ))}
              </tfoot>
            )}
          </table>
          <div className={estilos.observacionesHoja}>
            <p>
              <strong>Observaciones</strong>
            </p>
            <p className={estilos.textoObservaciones}>{p === 0 ? hoja.observaciones : ''}</p>
          </div>
          <p className={estilos.numeroPagina}>Página : {p + 1}</p>
          <p className={estilos.recibe}>Recibe: _____________________________________</p>
          <p className={estilos.leyenda}>
            La firma de este documento implica la aceptación total de los documentos y valores
            informados
          </p>
        </section>
      ))}
    </>
  );
}

function HojaCargada({ parametros }: { parametros: ParametrosHoja }) {
  const hoja = useHojaEntrega(parametros);
  const datos = hoja.data;

  useEffect(() => {
    if (datos) window.print();
  }, [datos]);

  if (hoja.isPending) {
    return (
      <p className={estilos.mensajeHoja} role="status">
        Cargando…
      </p>
    );
  }
  if (hoja.isError) {
    return (
      <p className={estilos.mensajeHoja} role="alert">
        {mensajeError(hoja.error)}
      </p>
    );
  }
  return <Hoja hoja={hoja.data} />;
}

/**
 * "Imprimir" of Reporte de Entregas (vwLEntregaTR.asp): the sheet of a delivery already made,
 * outside the common layout. The API sends it ready to draw, the same one it writes in the Word.
 */
export default function ImprimirReporteEntregaPage() {
  const { producto, ano, nroEntrega } = useParams();
  const nAno = Number(ano);
  const nEntrega = Number(nroEntrega);
  return (
    <main className={estilos.hoja}>
      {esProductoEntrega(producto) && Number.isInteger(nAno) && Number.isInteger(nEntrega) ? (
        <HojaCargada parametros={{ producto, ano: nAno, nroEntrega: nEntrega }} />
      ) : (
        <p className={estilos.mensajeHoja} role="alert">
          La entrega pedida no es válida.
        </p>
      )}
    </main>
  );
}
