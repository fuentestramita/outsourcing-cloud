import { useMutation } from '@tanstack/react-query';
import { request } from '../../shared/lib/http';
import { resultadoSchema, type Producto } from './schemas';

export interface PedidoCarga {
  producto: Producto;
  archivo: File;
  /** Excel rows of duplicates to load anyway. */
  forzar?: number[];
}

/** Sends the Excel file; the API reads it in memory and loads each row. */
export function useCargarBanco() {
  return useMutation({
    mutationFn: ({ producto, archivo, forzar }: PedidoCarga) => {
      const body = new FormData();
      body.append('producto', producto);
      if (forzar) body.append('forzar', JSON.stringify(forzar));
      body.append('archivo', archivo);
      return request('/carga-banco', resultadoSchema, { method: 'POST', body });
    },
  });
}
