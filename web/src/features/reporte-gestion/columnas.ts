import type { Conteos, ProductoGestion } from './schemas';

/** Count columns, with the titles of lstReporteGestion.asp. */
export const COLUMNAS: readonly { clave: keyof Conteos; titulo: string }[] = [
  { clave: 'solicitadas', titulo: 'Solicitadas Banco' },
  { clave: 'entregadas', titulo: 'Entregadas' },
  { clave: 'aceptadas', titulo: 'Aceptadas' },
  { clave: 'ingresadas', titulo: 'Ingresadas' },
  { clave: 'rechazadas', titulo: 'Rechazadas' },
  { clave: 'reparos', titulo: 'Reparos' },
];

/** First header cell of each table, as the ASP. */
export const TITULO_TABLA: Record<ProductoGestion, string> = {
  P: '1° Inscripción',
  M: 'Anotación MT',
  T: 'Transferencias',
  A: 'Alzamiento',
};
