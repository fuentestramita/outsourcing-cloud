import type { PantallaDigitacion } from '../digitacion/use-registro-digitacion';

/** The same form on records "T" (frmTransferencia.asp) or "B" (frmTransferenciaBanco.asp). */
export interface TipoTransferencia {
  /** Route of the page, of the API and first part of the query keys. */
  recurso: 'transferencia' | 'transferencia-banco';
  nombre: string;
  pantalla: PantallaDigitacion;
  /** Cert.L. and Cert.Copec, which frmTransferenciaBanco.asp does not have. */
  certificados: boolean;
}

export const TRANSFERENCIA: TipoTransferencia = {
  recurso: 'transferencia',
  nombre: 'Transferencia',
  pantalla: 'transferencia',
  certificados: true,
};

export const TRANSFERENCIA_BANCO: TipoTransferencia = {
  recurso: 'transferencia-banco',
  nombre: 'Transferencia a Banco',
  pantalla: 'transferenciaBanco',
  certificados: false,
};
