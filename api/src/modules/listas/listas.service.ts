import { AppError, ValidationError } from '../../shared/errors.js';
import { LISTAS, type Lista } from './listas.config.js';
import type { ListasRepository } from './listas.repository.js';
import type { DatosAgregar } from './listas.schemas.js';

const FORMATO = {
  entero: { patron: /^\d{1,9}$/, mensaje: 'Ingrese un monto en pesos, solo números' },
  decimal: {
    patron: /^\d{1,9}(,\d{1,4})?$/,
    mensaje: 'Ingrese un número, con coma para los decimales (ejemplo: 0,75)',
  },
} as const;

const invalido = (path: string, message: string) =>
  new ValidationError([{ path: `body.${path}`, message }]);

/** "007" → "7", "0,70" → "0,7": the procedure compares texts to find duplicates. */
function normalizarMonto(valor: string): string {
  const [entero = '', decimales = ''] = valor.split(',');
  const sinCeros = decimales.replace(/0+$/, '');
  return String(Number(entero)) + (sinCeros ? `,${sinCeros}` : '');
}

export function createListasService(repository: ListasRepository) {
  return {
    /** Adds an item to a list of the forms; 409 if it exists, as the notice of the ASP. */
    async agregar(lista: Lista, datos: DatosAgregar): Promise<{ valor: string }> {
      const { tipo, largo } = LISTAS[lista];
      let { valor } = datos;
      if (tipo === 'entero' || tipo === 'decimal') {
        // spListadoMonto converts every amount to a number: a single bad one would leave all the
        // forms without their lists.
        const { patron, mensaje } = FORMATO[tipo];
        if (!patron.test(valor)) throw invalido('valor', mensaje);
        valor = normalizarMonto(valor);
      } else if (valor.length > largo) {
        throw invalido('valor', `Máximo ${String(largo)} caracteres`);
      }
      if (tipo === 'modelo' && datos.marcaId === undefined) {
        throw invalido('marcaId', 'Seleccione primero la Marca');
      }
      const agregado = await repository.agregar(lista, valor, datos.marcaId ?? null);
      if (agregado === null) {
        throw new AppError(`El valor "${valor}" ya existe en la lista`, 409, 'VALOR_DUPLICADO');
      }
      return { valor: agregado };
    },
  };
}

export type ListasService = ReturnType<typeof createListasService>;
