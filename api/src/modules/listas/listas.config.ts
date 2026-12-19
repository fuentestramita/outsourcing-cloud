import type { Permission } from '../permissions/permissions.js';

const PI = 'primeraInscripcion.editar';
const TR = 'transferencia.editar';
const AL = 'alzamiento.editar';
const MT = 'meraTenencia.editar';
const RMT = 'reingresoMeraTenencia.editar';

interface ConfigLista {
  proc: string;
  /** Forms whose "?" button adds to the list: any of them is enough. */
  permisos: readonly Permission[];
  /** Longest text the column holds. */
  largo: number;
  tipo: 'texto' | 'modelo' | 'entero' | 'decimal';
}

const texto = (proc: string, largo: number, ...permisos: Permission[]) =>
  ({ proc, largo, permisos, tipo: 'texto' }) satisfies ConfigLista;
const monto = (proc: string, tipo: 'entero' | 'decimal', ...permisos: Permission[]) =>
  ({ proc, largo: 15, permisos, tipo }) satisfies ConfigLista;

/**
 * The lists that can grow from a form: exactly the ones with a "?" button in the ASP, which built
 * the procedure name with what the browser sent (ajaxInsertValorCombo.asp).
 */
export const LISTAS = {
  estados: texto('spCMBInsertEstado', 128, PI),
  observacionesEntrega: texto('spCMBInsertObsEntrega', 128, PI),
  tiposVehiculo: texto('spCMBInsertTipoVehiculo', 128, PI, TR),
  marcas: texto('spCMBInsertMarcas', 128, PI, TR),
  modelos: { ...texto('spCMBInsertModelos', 128, PI, TR), tipo: 'modelo' },
  unidadesCarga: texto('spCMBInsertUnidadCarga', 50, PI),
  combustibles: texto('spCMBInsertCombustible', 50, PI),
  unidadesPotencia: texto('spCMBInsertUnidadPotencia', 128, PI),
  carrocerias: texto('spCMBInsertCarroceria', 128, PI),
  tiposDocumento: texto('spCMBInsertTipoDocumento', 60, PI, TR, MT, RMT),
  naturalezas: texto('spCMBInsertNaturalezaDoc', 128, MT, RMT),
  notarios: texto('spCMBInsertNotarios', 128, TR, MT, RMT),
  ciudades: texto('spCMBInsertCiudades', 50, MT, RMT),
  titulos: texto('spCMBInsertTituloMT', 128, MT, RMT),
  calidades: texto('spCMBInsertCalidadMT', 128, MT, RMT),
  valorTramita: monto('spCMBInsertValorTramita', 'decimal', TR, AL, MT),
  valorNotaria: monto('spCMBInsertValorNotaria', 'entero', TR, AL, MT),
  valorAnotacion: monto('spCMBInsertValorAnotacion', 'entero', AL, MT),
  valorTransferencia: monto('spCMBInsertValorTransferencia', 'entero', TR),
  valorCav: monto('spCMBInsertValorCAV', 'entero', TR),
  valorDespachoCorreo: monto('spCMBInsertValorDespachoCorreo', 'decimal', TR),
} as const satisfies Record<string, ConfigLista>;

export type Lista = keyof typeof LISTAS;
export const NOMBRES_LISTA = Object.keys(LISTAS) as [Lista, ...Lista[]];
