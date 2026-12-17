/*
 * Values frmPrimeraInscripcion.asp writes in a new form (decision of the user for Mera Tenencia,
 * applied the same way here: the same values, kept in one place).
 */

export const OFICINA_INICIAL = 'ALAMEDA';
export const NRO_PLACAS_INICIAL = '2';
export const VALOR_INSCRIPCION_INICIAL = '62860';
export const VALOR_TRAMITA_INICIAL = '0,3';
export const VALOR_SERVICIO_TAG_INICIAL = '0';

/** Checking TAG proposes this Servicio TAG amount (toggleTAG of the ASP). */
export const VALOR_SERVICIO_TAG_CON_TAG = '0,15';

/** Clients whose new form starts with Valor Notaría 0. */
const CLIENTES_NOTARIA_CERO = [3, 4];
export const notariaNueva = (clienteId: number) =>
  CLIENTES_NOTARIA_CERO.includes(clienteId) ? '0' : '';

/** Origen of a new form: BGL for client 8. */
const CLIENTE_ORIGEN_BGL = 8;
export const origenNuevo = (clienteId: number) => (clienteId === CLIENTE_ORIGEN_BGL ? 'BGL' : '');

/** Date after which the ASP asks for the "formulario 88" when a form opens. */
export const FECHA_LIMITE_F88 = '29/12/2014';

/** Number of despachos the ASP saves (the fourth one has no fields on screen). */
export const DESPACHOS_GUARDADOS = 4;
/**
 * The despacho each block reads (spSelectDespacho). As the ASP (decision of the user): blocks 3 and
 * the hidden 4 read number 2, and each block saves with its own number.
 */
export const DESPACHO_LEIDO = [1, 2, 2, 2] as const;
