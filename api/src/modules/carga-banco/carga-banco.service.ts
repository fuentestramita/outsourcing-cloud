import type { Logger } from '../../shared/logger.js';
import { ValidationError } from '../../shared/errors.js';
import type { CargaBancoRepository } from './carga-banco.repository.js';
import { CARGAS, type Producto } from './cargas.js';
import { leerHoja } from './hoja.js';
import { FilaError, LectorFila } from './valores.js';

export interface ResultadoCarga {
  producto: Producto;
  /** Data rows of the file (not empty). */
  filas: number;
  cargadas: number;
  /** Rows without the key data the ASP checked (e.g. without PPU). */
  omitidas: number;
  duplicados: {
    forzable: boolean;
    titulos: string[];
    filas: { fila: number; valores: string[] }[];
  };
  errores: { fila: number; mensaje: string }[];
}

export interface PedidoCarga {
  clienteId: number;
  producto: Producto;
  archivo: Buffer;
  /** Excel rows of duplicates the user ticked to load again; the rest of the file is skipped. */
  forzar?: readonly number[];
}

export function createCargaBancoService(repository: CargaBancoRepository, logger: Logger) {
  return {
    /** Loads a bank file row by row, as carga*.asp did. Each row is independent. */
    async cargar({ clienteId, producto, archivo, forzar }: PedidoCarga): Promise<ResultadoCarga> {
      const carga = CARGAS[producto];
      if (forzar && !carga.forzable) {
        throw new ValidationError([
          { path: 'forzar', message: 'Esta carga no permite volver a cargar duplicados' },
        ]);
      }
      // Vehicle types already looked up in this file.
      const tipos = new Map<string, Promise<number | null>>();
      const tipoVehiculo = (nombre: string) => {
        let id = tipos.get(nombre);
        if (!id) {
          id = repository.tipoVehiculo(nombre);
          tipos.set(nombre, id);
        }
        return id;
      };
      const hoja = leerHoja(archivo);
      const marcadas = forzar ? new Set(forzar) : undefined;
      const resultado: ResultadoCarga = {
        producto,
        filas: hoja.filas.length,
        cargadas: 0,
        omitidas: 0,
        duplicados: { forzable: carga.forzable, titulos: carga.titulosDuplicados, filas: [] },
        errores: [],
      };

      for (const fila of hoja.filas) {
        if (marcadas && !marcadas.has(fila.numero)) continue;
        try {
          const preparada = await carga.preparar(new LectorFila(fila, hoja.titulos), {
            clienteId,
            modo: marcadas ? -2 : -1,
            tipoVehiculo,
          });
          if (!preparada) {
            resultado.omitidas++;
            continue;
          }
          const status = await repository.cargar(carga.proc, preparada.entradas, carga.status);
          if (carga.esDuplicado(status)) {
            resultado.duplicados.filas.push({ fila: fila.numero, valores: preparada.duplicado });
          } else {
            resultado.cargadas++;
          }
          if (preparada.historico) await repository.historico(clienteId, preparada.historico);
        } catch (error) {
          if (error instanceof FilaError) {
            resultado.errores.push({ fila: fila.numero, mensaje: error.message });
          } else {
            logger.error(
              { err: error, producto, fila: fila.numero },
              'carga de banco: fila con error',
            );
            resultado.errores.push({ fila: fila.numero, mensaje: 'No se pudo cargar la fila' });
          }
        }
      }
      return resultado;
    },
  };
}

export type CargaBancoService = ReturnType<typeof createCargaBancoService>;
