/** "Tasa" of the ASP: the Derecho Municipal is 1.5 % of the higher of Precio Venta and Avalúo. */
const TASA_DERECHO_MUNICIPAL = 1.5;

const numeroDe = (v: string) => (v.trim() === '' ? NaN : Number(v.trim().replace(',', '.')));

/**
 * CalculaDerechoMunicipal of the ASP: 1.5 % of the Precio Venta when it is higher than the
 * Avalúo Fiscal, otherwise of the Avalúo; empty when the Avalúo is not a number.
 */
export function derechoMunicipal(precioVenta: string, avaluoFiscal: string): string {
  const avaluo = numeroDe(avaluoFiscal);
  if (Number.isNaN(avaluo)) return '';
  const precio = Number.isNaN(numeroDe(precioVenta)) ? 0 : numeroDe(precioVenta);
  return String(Math.round((Math.max(precio, avaluo) * TASA_DERECHO_MUNICIPAL) / 100));
}
