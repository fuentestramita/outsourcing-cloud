import { z } from 'zod';
import type { Permission } from '../permissions/permissions.js';

/**
 * Screens whose time of use is recorded in Digitacion (spDigitacion), as the ASP does. The
 * name is the exact text the ASP stores in Formulario, so the reports keep grouping them.
 * A screen is recorded only if the user can see it.
 */
export const PANTALLAS = {
  historicoCarga: { formulario: 'Histórico de Carga', permiso: 'historicoCarga.ver' },
  avaluoFiscal: { formulario: 'Excel Avaluo Fiscal', permiso: 'avaluoFiscal.ver' },
  controlPagos: { formulario: 'Control Pagos', permiso: 'controlPagos.ver' },
  pdfEntrega: { formulario: 'PDF de Entrega', permiso: 'pdfEntrega.ver' },
  flujoCaja: { formulario: 'Flujo de Caja', permiso: 'flujoCaja.ver' },
  productos: { formulario: 'Maestro', permiso: 'productos.ver' },
  reporteEntregas: { formulario: 'Reporte de Entregas', permiso: 'reporteEntregas.ver' },
  // lstReporteGestion.asp records itself as "Reporte de Entregas" (copied text); kept as the ASP.
  reporteGestion: { formulario: 'Reporte de Entregas', permiso: 'reporteGestion.ver' },
  reporteDigitacion: { formulario: 'Reporte Digitación', permiso: 'reporteDigitacion.ver' },
  // lstReporteValija.asp and its print page record themselves as "Reporte Digitación" (copied
  // text); kept as the ASP.
  reporteValija: { formulario: 'Reporte Digitación', permiso: 'reporteValija.ver' },
  archivoRegistro: { formulario: 'Genera Archivo TXT', permiso: 'archivoRegistro.generar' },
  generaDvd: { formulario: 'Genera DVD', permiso: 'generaDvd.generar' },
  cargaBanco: { formulario: 'Carga Banco', permiso: 'cargaBanco.cargar' },
  reingreso: { formulario: 'Formulario Reingreso', permiso: 'reingreso.ver' },
  alzamiento: { formulario: 'Formulario Alzamiento', permiso: 'alzamiento.ver' },
  reingresoMeraTenencia: {
    formulario: 'Formulario Reingreso Mera Tenencia',
    permiso: 'reingresoMeraTenencia.ver',
  },
  meraTenencia: { formulario: 'Formulario Mera Tenencia', permiso: 'meraTenencia.ver' },
  primeraInscripcion: {
    formulario: 'Formulario Primera Inscripción',
    permiso: 'primeraInscripcion.ver',
  },
  transferencia: {
    formulario: 'Formulario Transferencia Cliente',
    permiso: 'transferencia.ver',
  },
  // frmTransferenciaBanco.asp.
  transferenciaBanco: { formulario: 'Formulario Transferencia', permiso: 'transferencia.ver' },
  entregaPrimeraInscripcion: {
    formulario: 'Entrega Primera Inscripción',
    permiso: 'entregas.ver',
  },
  entregaTransferencia: { formulario: 'Entrega Transferencias', permiso: 'entregas.ver' },
  entregaTransferenciaBanco: {
    formulario: 'Entrega Transferencias Banco',
    permiso: 'entregas.ver',
  },
  entregaReingreso: { formulario: 'Entrega Reingresos', permiso: 'entregas.ver' },
} as const satisfies Record<string, { formulario: string; permiso: Permission }>;

export type Pantalla = keyof typeof PANTALLAS;

const pantallas = Object.keys(PANTALLAS) as [Pantalla, ...Pantalla[]];

export const inicioSchemas = {
  body: z.object({ pantalla: z.enum(pantallas) }).strict(),
};

export const finSchemas = {
  body: z.object({ registro: z.string().min(1).max(200) }).strict(),
};
