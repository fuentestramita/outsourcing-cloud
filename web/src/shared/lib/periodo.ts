/** Months and years of the period combos (the ASP pages offer years from 2008). */
export const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export const PRIMER_ANO = 2008;

export const nombreMes = (mes: number): string => MESES[mes - 1] ?? String(mes);

export const OPCIONES_MES = MESES.map((label, i) => ({ value: String(i + 1), label }));

/** Current year first, down to PRIMER_ANO. */
export function opcionesAno(hoy = new Date()) {
  const actual = hoy.getFullYear();
  return Array.from({ length: actual - PRIMER_ANO + 1 }, (_, i) => {
    const ano = String(actual - i);
    return { value: ano, label: ano };
  });
}
