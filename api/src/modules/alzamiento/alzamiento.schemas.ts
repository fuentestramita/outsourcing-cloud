import { z } from 'zod';
import {
  anoFiltro,
  fecha,
  idOpcional,
  numero,
  observacionesLimbo,
  ppu,
  ppuDv,
  texto,
} from '../formulario-producto/comun.schemas.js';

/** "Observación de entrega" of frmAlzamiento.asp (fixed list, no table). */
export const OBSERVACIONES_ENTREGA = [
  { id: 1, texto: 'Alzamiento' },
  { id: 2, texto: 'Corrección' },
  { id: 3, texto: 'Reingreso' },
  { id: 4, texto: 'Devolución' },
] as const;

/**
 * An amount of ValoresCobro as listed ("0,15", "4330"); '' = none. Stored as a float. Saved rows may
 * hold a value outside the list (e.g. -1), which must be sent back unchanged.
 */
const monto = z
  .string()
  .trim()
  .regex(/^(-?\d{1,12}([.,]\d{1,6})?)?$/, 'Valor no válido')
  .default('')
  .transform((v) => (v === '' ? null : Number(v.replace(',', '.'))));

const bit = z.boolean().default(false);

export const datosSchema = z.strictObject({
  anoFiltro,
  ppu,
  ppuDv,
  fechaRecepcionBanco: fecha,
  nroOperacion: texto(15),
  observacionEntregaId: z
    .number()
    .int()
    .refine((id) => OBSERVACIONES_ENTREGA.some((o) => o.id === id), 'Observación no válida')
    .nullable()
    .default(null),
  material: texto(128),
  inscripcionOriginal: bit,
  fechaIngresoRnvm: fecha,
  estadoId: idOpcional,
  comentario: texto(1024),
  fechaSolicitudRnvm: fecha,
  chkRut: bit,
  chkEc: bit,
  nroSolicitudRnvm: numero(18),
  folio: numero(18),
  oficina: texto(50),
  observacionesLimbo,
  valorTramita: monto,
  valorNotaria: monto,
  valorAnotacion: monto,
  entregaAlzamiento: bit,
  oficinaSolicitudMt: texto(20),
  nroSolicitudMt: numero(15),
  fechaSolicitudMt: fecha,
  anotacionMeraTenencia: bit,
  anotacionProhibiciones: bit,
  declaracionJurada: bit,
  mandatoSeguro: bit,
  copiaContratoLeasing: bit,
  escrituraAlzamiento: bit,
  factura: bit,
  actaEntregaVoluntaria: bit,
  ordenJudicial: bit,
});

export type DatosAlzamiento = z.output<typeof datosSchema>;

export { ppuSchemas } from '../formulario-producto/comun.schemas.js';
export const crearSchemas = { body: datosSchema };
export const modificarSchemas = { params: z.object({ ppu }), body: datosSchema };
