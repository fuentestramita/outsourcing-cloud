import { z } from 'zod';
import { request } from './http';

/**
 * A PDF that exists on the file server: its name and an opaque reference the API signed. The web
 * never builds file names: it sends the reference to the API, which checks the session and answers
 * with a short-lived token of the file server.
 */
export const enlaceArchivoSchema = z.object({ nombre: z.string(), ref: z.string() });

export type EnlaceArchivo = z.infer<typeof enlaceArchivoSchema>;

const descargaSchema = z.object({ url: z.url(), token: z.string().min(1) });

/**
 * Opens a PDF in a new tab. The tab is opened at once, inside the click, so the browser does not
 * block it; then the token is posted to the file server in that tab (form field "t"). Nothing of
 * the file goes in a URL.
 */
export async function abrirArchivo(ref: string): Promise<void> {
  const ventana = `pdf-${crypto.randomUUID()}`;
  const destino = window.open('about:blank', ventana);
  if (!destino) {
    throw new Error(
      'El navegador bloqueó la pestaña del PDF. Permita las ventanas emergentes de este sitio.',
    );
  }
  // The PDF page cannot reach this one.
  destino.opener = null;
  try {
    const { url, token } = await request('/archivos/abrir', descargaSchema, {
      method: 'POST',
      body: { ref },
    });
    enviarToken(url, token, ventana);
  } catch (error) {
    destino.close();
    throw error;
  }
}

function enviarToken(url: string, token: string, ventana: string) {
  const formulario = document.createElement('form');
  formulario.method = 'POST';
  formulario.action = url;
  formulario.target = ventana;
  formulario.hidden = true;
  const campo = document.createElement('input');
  campo.type = 'hidden';
  campo.name = 't';
  campo.value = token;
  formulario.append(campo);
  document.body.append(formulario);
  formulario.submit();
  formulario.remove();
}
