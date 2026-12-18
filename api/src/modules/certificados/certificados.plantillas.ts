import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { AppError, NotFoundError } from '../../shared/errors.js';
import { NOMBRE_IMAGEN, plantillasSchema, type Plantillas } from './certificados.schemas.js';

/**
 * Templates of the certificates: per client, the header, the signatures and the TAG text. They hold
 * personal data of bank officers (names, RUT, signatures), so they live in a private folder outside
 * the repository (CERTIFICADOS_DIR): a local folder in development, a private storage share mounted
 * in the container in Azure. Layout: plantillas.json and imagenes/<nombre>.
 */
export interface PlantillasStore {
  leer(): Promise<Plantillas>;
  imagen(nombre: string): Promise<Buffer>;
}

export class CertificadosNoConfiguradosError extends AppError {
  constructor() {
    super(
      'Los certificados no están configurados en el servidor.',
      503,
      'CERTIFICADOS_NO_CONFIGURADOS',
    );
  }
}

export function createPlantillasStore(directorio: string | undefined): PlantillasStore {
  const ruta = (...partes: string[]) => {
    if (!directorio) throw new CertificadosNoConfiguradosError();
    return path.join(directorio, ...partes);
  };

  return {
    async leer() {
      let texto: string;
      try {
        texto = await readFile(ruta('plantillas.json'), 'utf8');
      } catch (error) {
        if (error instanceof CertificadosNoConfiguradosError) throw error;
        throw new Error('CERTIFICADOS_DIR: plantillas.json could not be read', { cause: error });
      }
      const resultado = plantillasSchema.safeParse(JSON.parse(texto));
      if (!resultado.success) {
        throw new Error(
          `CERTIFICADOS_DIR: plantillas.json is not valid: ${resultado.error.message}`,
        );
      }
      return resultado.data;
    },

    async imagen(nombre) {
      // The name is checked by the route and against the templates; checked again before the disk.
      if (!NOMBRE_IMAGEN.test(nombre)) throw new NotFoundError('Imagen no encontrada');
      try {
        return await readFile(ruta('imagenes', nombre));
      } catch (error) {
        if (error instanceof CertificadosNoConfiguradosError) throw error;
        throw new NotFoundError('Imagen no encontrada');
      }
    },
  };
}
