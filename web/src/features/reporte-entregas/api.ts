import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { descargarArchivo, request } from '../../shared/lib/http';
import { puedeBuscar } from './consulta-url';
import {
  hojaEntregaSchema,
  paginaEntregasSchema,
  type ConsultaEntregas,
  type ParametrosHoja,
} from './schemas';

export function useReporteEntregas(consulta: ConsultaEntregas) {
  return useQuery({
    queryKey: ['reporte-entregas', consulta],
    queryFn: ({ signal }) =>
      request('/reporte-entregas', paginaEntregasSchema, { query: { ...consulta }, signal }),
    // As the ASP, nothing is listed until a delivery number or a date is given.
    enabled: puedeBuscar(consulta),
    // Keeps the current page visible while the next one loads.
    placeholderData: keepPreviousData,
  });
}

const rutaHoja = ({ producto, ano, nroEntrega }: ParametrosHoja) =>
  `/reporte-entregas/${producto}/${String(ano)}/${String(nroEntrega)}`;

/** The sheet of a delivery, to print it. */
export function useHojaEntrega(parametros: ParametrosHoja) {
  return useQuery({
    queryKey: ['reporte-entregas', 'hoja', parametros],
    queryFn: ({ signal }) => request(rutaHoja(parametros), hojaEntregaSchema, { signal }),
  });
}

/** The same sheet as a .docx file. */
export function useDescargarWord() {
  return useMutation({
    mutationFn: (parametros: ParametrosHoja) =>
      descargarArchivo(`${rutaHoja(parametros)}/word`, 'entrega.docx'),
  });
}
