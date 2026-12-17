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

/** Rows of "Rechazos RNVM" in frmReingreso.asp. */
export const MAX_RECHAZOS = 4;

const rechazo = z.strictObject({
  nroSolicitud: z
    .string({ error: 'Ingrese el Nro Solicitud' })
    .trim()
    .regex(/^\d{1,18}$/, 'Ingrese el Nro Solicitud (solo números)')
    .transform(Number),
  fecha,
  oficina: texto(1024),
});

export const datosSchema = z.strictObject({
  ppu,
  ppuDv,
  nroOperacion: texto(15),
  nroSolicitudRnvm: numero(18),
  entregaListado: z.boolean().default(false),
  fechaSolicitudRnvm: fecha,
  chkRut: z.boolean().default(false),
  chkEc: z.boolean().default(false),
  material: texto(128),
  oficina: texto(50),
  fechaRecepcionBanco: fecha,
  estadoId: idOpcional,
  avisoCav: z.boolean().default(false),
  correlativoEntrega: numero(9),
  folio: numero(18),
  observacionesLimbo,
  causaRechazo: texto(128),
  solicitudBanco: z.boolean().default(false),
  fechaSolicitudBanco: fecha,
  documentosSolicitados: texto(2048),
  anoFiltro,
  rechazos: z
    .array(rechazo)
    .max(MAX_RECHAZOS, `Máximo ${String(MAX_RECHAZOS)} rechazos`)
    .default([]),
});

export type DatosReingreso = z.output<typeof datosSchema>;

export { ppuSchemas } from '../formulario-producto/comun.schemas.js';
export const crearSchemas = { body: datosSchema };
export const modificarSchemas = { params: z.object({ ppu }), body: datosSchema };
