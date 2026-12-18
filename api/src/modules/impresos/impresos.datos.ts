import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from '../../shared/errors.js';
import { datosImpresosSchema, type DatosImpresos } from './impresos.schemas.js';

/**
 * Private data of the printouts (solicitante and TGR23 notaries), read from IMPRESOS_DIR/impresos.json:
 * a local folder in development, a private storage share mounted in the container in Azure.
 */
export interface DatosImpresosStore {
  leer(): Promise<DatosImpresos>;
}

export class ImpresosNoConfiguradosError extends AppError {
  constructor() {
    super(
      'Los formularios impresos no están configurados en el servidor.',
      503,
      'IMPRESOS_NO_CONFIGURADOS',
    );
  }
}

export function createDatosImpresosStore(directorio: string | undefined): DatosImpresosStore {
  return {
    async leer() {
      if (!directorio) throw new ImpresosNoConfiguradosError();
      let texto: string;
      try {
        texto = await readFile(path.join(directorio, 'impresos.json'), 'utf8');
      } catch (error) {
        throw new Error('IMPRESOS_DIR: impresos.json could not be read', { cause: error });
      }
      const resultado = datosImpresosSchema.safeParse(JSON.parse(texto));
      if (!resultado.success) {
        throw new Error(`IMPRESOS_DIR: impresos.json is not valid: ${resultado.error.message}`);
      }
      return resultado.data;
    },
  };
}

/** Blank official forms, part of the image (api/assets/impresos), same depth from src/ and dist/. */
export const DIRECTORIO_FONDOS = fileURLToPath(
  new URL('../../../assets/impresos/', import.meta.url),
);
