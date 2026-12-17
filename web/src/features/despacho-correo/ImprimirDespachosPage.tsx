import { useEffect, useRef } from 'react';
import { useParams } from 'react-router';
import { HttpError } from '../../shared/lib/http';
import { useImprimirDespachos } from './api';
import styles from './despacho-correo.module.css';
import { HojaDespacho } from './HojaDespacho';

const dos = (n: number) => String(n).padStart(2, '0');
const hoy = (fecha = new Date()) =>
  `${dos(fecha.getDate())}/${dos(fecha.getMonth() + 1)}/${String(fecha.getFullYear())}`;

function mensajeError(error: Error) {
  if (error instanceof HttpError && error.code === 'CLIENTE_REQUERIDO') {
    return 'Debe seleccionar un cliente en Inicio antes de reimprimir.';
  }
  return error instanceof HttpError && error.status < 500
    ? error.message
    : 'No se pudieron cargar los despachos.';
}

/**
 * Print view of the dispatch sheets (printDespachoCorreo.asp), outside the common layout: the
 * mass print (/despacho-correo/imprimir) or one re-print (/despacho-correo/imprimir/:id). As the
 * ASP, opening it marks the sheets as dispatched, so the request is sent only once.
 */
export default function ImprimirDespachosPage() {
  const { id: idParam } = useParams();
  const id = idParam === undefined ? undefined : Number(idParam);
  const valido = id === undefined || (Number.isInteger(id) && id > 0);
  const imprimir = useImprimirDespachos();
  const { mutate } = imprimir;
  const enviado = useRef(false);

  useEffect(() => {
    if (!valido || enviado.current) return;
    enviado.current = true;
    mutate(id);
  }, [id, valido, mutate]);

  const hojas = imprimir.data?.hojas;
  useEffect(() => {
    if (hojas && hojas.length > 0) window.print();
  }, [hojas]);

  let contenido;
  if (!valido) {
    contenido = <p role="alert">Despacho no válido.</p>;
  } else if (imprimir.isError) {
    contenido = <p role="alert">{mensajeError(imprimir.error)}</p>;
  } else if (!hojas) {
    contenido = <p role="status">Cargando…</p>;
  } else if (hojas.length === 0) {
    contenido = <p role="status">No hay registros para imprimir</p>;
  } else {
    const fecha = hoy();
    contenido = hojas.map((hoja) => (
      <HojaDespacho key={`${hoja.tipoSolicitudId}-${String(hoja.id)}`} hoja={hoja} fecha={fecha} />
    ));
  }

  return (
    <main className={styles.impresion}>
      <h1 className={styles.oculto}>Despachos por correo</h1>
      {contenido}
    </main>
  );
}
