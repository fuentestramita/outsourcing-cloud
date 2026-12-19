/**
 * frmTransferencia.asp ("T") and frmTransferenciaBanco.asp ("B") are the same form on records of
 * a different type; "B" was an older copy of "T".
 */
export interface TipoTransferencia {
  codigo: 'T' | 'B';
  /** Name in messages. */
  nombre: string;
  /** Name in the log. */
  recurso: string;
}

export const TRANSFERENCIA: TipoTransferencia = {
  codigo: 'T',
  nombre: 'Transferencia',
  recurso: 'transferencia',
};

export const TRANSFERENCIA_BANCO: TipoTransferencia = {
  codigo: 'B',
  nombre: 'Transferencia a Banco',
  recurso: 'transferencia-banco',
};

/*
 * Values frmTransferencia.asp writes in a new form (same criterion as Mera Tenencia and Primera
 * Inscripción: the same values, kept in one place).
 */

export const NOTARIO_INICIAL = 247;
export const VALOR_NOTARIA_INICIAL = '0';
export const VALOR_TRAMITA_INICIAL = '0,3';
export const VALOR_TRANSFERENCIA_INICIAL = '27540';
export const OFICINA_ENTREGA_ALZAMIENTO_INICIAL = 'ALAMEDA';

/* Values of a new frmTransferenciaBanco.asp, where they differ. */
export const NOTARIO_INICIAL_BANCO = 102;
export const VALOR_NOTARIA_INICIAL_BANCO = '2000';
export const VALOR_TRANSFERENCIA_INICIAL_BANCO = '21330';
const CLIENTES_TRAMITA_BANCO_MENOR = [2, 5];
export const tramitaNuevoBanco = (clienteId: number) =>
  CLIENTES_TRAMITA_BANCO_MENOR.includes(clienteId) ? '0,7' : '0,75';

/** Valor CAV of a new form: 1680 for client 2, 840 for the others. */
const CLIENTE_CAV_ALTO = 2;
export const cavNuevo = (clienteId: number) => (clienteId === CLIENTE_CAV_ALTO ? '1680' : '840');

/** Origen: BGL for client 8 when empty, in a new form and when one is opened. */
const CLIENTE_ORIGEN_BGL = 8;
export const origenDelCliente = (clienteId: number, origen: string) =>
  origen === '' && clienteId === CLIENTE_ORIGEN_BGL ? 'BGL' : origen;

/** The "Alzamiento" box stores this Valor Alzamiento Transferencia (0 when unchecked). */
export const VALOR_ALZAMIENTO = 3330;

/** Estado of the Alzamiento the ASP creates when the box is checked (decision of the user: kept). */
export const ESTADO_ALZAMIENTO_AUTOMATICO = 6;
