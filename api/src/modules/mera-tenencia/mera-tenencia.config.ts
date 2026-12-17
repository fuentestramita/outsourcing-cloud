/*
 * Values frmMeraTenencia.asp fixes in its code (kept as they are, decided by the user, 2026-12-17).
 * The RUT and phone of the solicitante of the search by contract are personal data: they come from
 * the environment (MERA_TENENCIA_RUT_SOLICITANTE / _TELEFONO_SOLICITANTE), not from here.
 */

/** Título and Calidad Mero Tenedor of a new one, and the value an ID 0 is shown as. */
export const TITULO_INICIAL = 1;
export const CALIDAD_INICIAL = 1;
/** Tipo and Naturaleza Documento of a new one, and when the stored one is empty. */
export const TIPO_DOCUMENTO_INICIAL = 2;
export const NATURALEZA_INICIAL = 2;
/** Lugar Documento (a Ciudad) when the stored one is empty. */
export const LUGAR_DOCUMENTO = 34;
/** Clients whose new Mera Tenencia proposes LUGAR_DOCUMENTO (the others: none). */
const CLIENTES_CON_LUGAR = [2, 3, 9];
/** Autorizante Documento (notario) of each client, for a new one or an empty stored one. */
const NOTARIO_POR_CLIENTE: Readonly<Record<number, number>> = { 2: 43, 3: 236, 9: 81 };
/** Valor Tramita of a new one. */
const TRAMITA_NUEVA: Readonly<Record<number, string>> = { 2: '0,4', 3: '0,4', 4: '0,4', 5: '0,4' };
/** Valor Tramita of the search by contract (Itaú differs from a new one in the ASP). */
const TRAMITA_CONTRATO: Readonly<Record<number, string>> = {
  2: '0,4',
  3: '0,4',
  4: '0,15',
  5: '0,4',
};
/** Valor Anotacion proposed by the ASP (when it is not in the list, the list shows its first one). */
export const ANOTACION_INICIAL = '4300';
/** Estado RNVM of the Mera Tenencias created from a contract. */
export const ESTADO_CONTRATO = 6;
/** "Origen" of a new one for this client, as Reingreso and Alzamiento (materialDelCliente). */
const CLIENTE_ORIGEN_BGL = 8;

export const notarioDelCliente = (clienteId: number): number | null =>
  NOTARIO_POR_CLIENTE[clienteId] ?? null;
export const lugarNuevo = (clienteId: number): number | null =>
  CLIENTES_CON_LUGAR.includes(clienteId) ? LUGAR_DOCUMENTO : null;
export const tramitaNueva = (clienteId: number): string => TRAMITA_NUEVA[clienteId] ?? '';
export const tramitaContrato = (clienteId: number): string | null =>
  TRAMITA_CONTRATO[clienteId] ?? null;
export const origenNuevo = (clienteId: number): string =>
  clienteId === CLIENTE_ORIGEN_BGL ? 'BGL' : '';

export interface SolicitanteContrato {
  rut: string | undefined;
  telefono: string | undefined;
}
