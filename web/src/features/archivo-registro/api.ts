import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { descargarArchivo, request } from '../../shared/lib/http';
import { pendientesSchema, vistaPreviaSchema, type EnvioBuscado } from './schemas';

const CLAVE = ['archivo-registro'] as const;
const NOMBRE = 'Registro.txt';

/**
 * Mera Tenencia of the active client marked to send to the Registro or, with a send, the ones of
 * that send.
 */
export function usePendientesRegistro(envio: EnvioBuscado | null) {
  return useQuery({
    queryKey: [...CLAVE, envio],
    queryFn: ({ signal }) =>
      request('/archivo-registro', pendientesSchema, {
        signal,
        ...(envio ? { query: { correlativo: envio.correlativo, ano: envio.ano } } : {}),
      }),
  });
}

export function useVistaPreviaRegistro() {
  return useMutation({
    mutationFn: (ids: number[]) =>
      request('/archivo-registro/vista-previa', vistaPreviaSchema, {
        method: 'POST',
        body: { ids },
      }),
  });
}

/** Marks the selected ones as sent and downloads the file. */
export function useGenerarRegistro() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (datos: { ids: number[]; correlativo: number }) =>
      descargarArchivo('/archivo-registro/generar', NOMBRE, { method: 'POST', body: datos }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLAVE }),
  });
}

/** The file of a send already done; marks nothing. */
export function useDescargarEnvio() {
  return useMutation({
    mutationFn: ({ correlativo, ano }: EnvioBuscado) =>
      descargarArchivo(`/archivo-registro/envios/${String(correlativo)}`, NOMBRE, {
        query: { ano },
      }),
  });
}
