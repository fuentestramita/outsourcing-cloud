import { useEffect, useRef } from 'react';
import { HttpError } from '../../shared/lib/http';

export function mensajeError(error: Error) {
  if (error instanceof HttpError && error.code === 'CLIENTE_REQUERIDO') {
    return 'Debe seleccionar un cliente en Inicio antes de imprimir.';
  }
  return error instanceof HttpError && error.status < 500
    ? error.message
    : 'No se pudo cargar el certificado.';
}

/** Opens the print dialog once the certificate and its images are on the page, as the ASP. */
export function useImprimirAlCargar(listo: boolean) {
  const hoja = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!listo || !hoja.current) return;
    let vigente = true;
    const imagenes = Array.from(hoja.current.querySelectorAll('img'));
    // An image that fails (or a browser without decode) does not stop the printing.
    const cargas = imagenes.map((img) => Promise.resolve().then(() => img.decode()));
    void Promise.allSettled(cargas).then(() => {
      if (vigente) window.print();
    });
    return () => {
      vigente = false;
    };
  }, [listo]);
  return hoja;
}
