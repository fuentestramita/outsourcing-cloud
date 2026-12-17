import { App } from 'antd';
import { useEffect } from 'react';
import { z } from 'zod';
import { useStatus } from '../../shared/ui/status/use-status';

/*
 * Pieces shared by the product forms (Reingreso, Alzamiento…), as in the ASP forms.
 */

export const NO_EXISTE = 'No existe los Datos Solicitados';
export const AVISO_PRODUCTOS = 'Esta PPU Tiene los siguientes productos Ingresados';

export const ppuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{1,6}$/, 'Patente no válida: hasta 6 letras y números');

export const busquedaPpuSchema = z.object({ ppu: ppuSchema });

/** Years of "Año Filtro" as the ASP: next year down to 2008, and "Todos" (-1). */
export function opcionesAno() {
  const hasta = new Date().getFullYear() + 1;
  const anos = Array.from({ length: hasta - 2008 + 1 }, (_, i) => String(hasta - i));
  return [...anos.map((a) => ({ value: a, label: a })), { value: '-1', label: 'Todos' }];
}

/** Route of a form opened on a plate, or new. */
export const rutaFormulario = (base: string, ppu: string | null) =>
  ppu === null ? base : `${base}?ppu=${encodeURIComponent(ppu)}`;

/**
 * Messages after searching a plate, once per opened plate (the ASP showed them with alert()):
 * "No existe…" (or `mensajeNoExiste`) and the products the plate has in any client.
 */
export function useAvisosBusqueda(opciones: {
  ppuBuscada: string | null;
  encontrado: boolean;
  productos: string[];
  mensajeNoExiste: string;
  claseNotificacion: string | undefined;
}) {
  const { message, notification } = App.useApp();
  const { setStatus } = useStatus();
  const { ppuBuscada, encontrado, productos, mensajeNoExiste, claseNotificacion } = opciones;

  useEffect(() => {
    if (ppuBuscada === null) return;
    if (!encontrado) {
      setStatus(mensajeNoExiste);
      void message.info(mensajeNoExiste);
    }
    if (productos.length > 0) {
      notification.info({
        title: AVISO_PRODUCTOS,
        description: productos.map((p) => `- ${p}`).join('\n'),
        className: claseNotificacion,
      });
    }
    // Only when the form opens: the form is remounted (new key) on each search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
