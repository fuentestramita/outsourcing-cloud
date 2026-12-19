import { useEffect } from 'react';
import { z } from 'zod';
import { request, requestVoid } from '../../shared/lib/http';

/** Screens whose time of use is recorded (the API keeps the list and the names the ASP uses). */
export type PantallaDigitacion =
  | 'historicoCarga'
  | 'avaluoFiscal'
  | 'controlPagos'
  | 'pdfEntrega'
  | 'flujoCaja'
  | 'productos'
  | 'reporteEntregas'
  | 'reporteGestion'
  | 'reporteDigitacion'
  | 'reporteValija'
  | 'archivoRegistro'
  | 'generaDvd'
  | 'cargaBanco'
  | 'reingreso'
  | 'alzamiento'
  | 'reingresoMeraTenencia'
  | 'meraTenencia'
  | 'primeraInscripcion'
  | 'transferencia'
  | 'transferenciaBanco'
  | 'entregaPrimeraInscripcion'
  | 'entregaTransferencia'
  | 'entregaTransferenciaBanco'
  | 'entregaReingreso';

const inicioSchema = z.object({ registro: z.string() });

/**
 * Records how long the user stays on a screen, as spDigitacion and marcaHorario.asp do in the
 * ASP: one row when the screen opens and its end time when the user leaves it, closes the tab or
 * the browser. A failure here never blocks the screen.
 */
export function useRegistroDigitacion(pantalla: PantallaDigitacion): void {
  useEffect(() => {
    let registro: string | undefined;
    let fuera = false;
    let cerrado = false;

    const terminar = () => {
      if (!registro || cerrado) return;
      cerrado = true;
      requestVoid('/digitacion/fin', {
        method: 'POST',
        body: { registro },
        keepalive: true,
        ignoreUnauthorized: true,
      }).catch(() => undefined);
    };

    request('/digitacion', inicioSchema, {
      method: 'POST',
      body: { pantalla },
      ignoreUnauthorized: true,
    })
      .then((respuesta) => {
        registro = respuesta.registro;
        if (fuera) terminar();
      })
      .catch(() => undefined);

    window.addEventListener('pagehide', terminar);
    return () => {
      fuera = true;
      window.removeEventListener('pagehide', terminar);
      terminar();
    };
  }, [pantalla]);
}
