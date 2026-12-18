import { z } from 'zod';
import { esRutValido, formatearRut } from '../../shared/rut.js';
import {
  anoFiltro,
  fecha,
  idOpcional,
  monto,
  numero,
  observacionesLimbo,
  ppu,
  ppuDv,
  texto,
} from '../formulario-producto/comun.schemas.js';

/** A valid RUT is formatted; another one is kept as typed (the ASP only warned, as Reingreso MT). */
const rut = texto(13).transform((v) => (esRutValido(v) ? formatearRut(v) : v));

/** N° de operación / contrato (Maestro.NroOperacion is varchar(15)). */
export const nroOperacion = z
  .string({ error: 'Ingrese el N° de contrato' })
  .trim()
  .min(1, 'Ingrese el N° de contrato')
  .max(15, 'Máximo 15 caracteres');

export const datosSchema = z.strictObject({
  anoFiltro,
  nroOperacion: texto(15),
  ppu,
  ppuDv,
  origen: texto(10),
  nroBienes: numero(4),
  nroSolicitud: numero(15),
  nroDocumento: numero(15),
  fechaSolicitud: fecha,
  chkRut: z.boolean().default(false),
  chkEc: z.boolean().default(false),
  fechaDocumento: fecha,
  rutPropietario: rut,
  razonSocialPropietario: texto(255),
  lugarDocumentoId: idOpcional,
  notarioId: idOpcional,
  tribunal: texto(50),
  anoCausa: numero(4),
  valorTramita: monto,
  valorNotaria: monto,
  valorAnotacion: monto,
  tituloMeraTenenciaId: idOpcional,
  calidadMeroTenedorId: idOpcional,
  razonSocialMeroTenedor: texto(255),
  rutMeroTenedor: rut,
  rutSolicitante: rut,
  telefonoSolicitante: texto(20),
  tipoDocumentoId: idOpcional,
  naturalezaDocumentoId: idOpcional,
  folio: numero(10),
  estadoId: idOpcional,
  anulaEnvioRegistro: z.boolean().default(false),
  fechaRecepcionBanco: fecha,
  observaciones: texto(1024),
  correlativo: numero(9),
  observacionesLimbo,
  enviarRegistro: z.boolean().default(false),
});

export type DatosMeraTenencia = z.output<typeof datosSchema>;

/** The form data of "Crear Mera Tenencias" do not carry a plate: each one gets its own. */
const plantillaSchema = datosSchema.omit({ ppu: true, ppuDv: true });

/** Rows typed in the list of the contract: a plate and, optionally, its check digit. */
const nuevaPpu = z.strictObject({ ppu, dv: ppuDv });

/** Upper bound of plates per call (the ASP list had 61 empty rows plus those of the contract). */
const MAX_PPUS = 200;

export const crearContratoSchema = z
  .strictObject({
    datos: plantillaSchema,
    /** Plates of the contract marked "Asignar" (from its Primeras Inscripciones). */
    asignar: z.array(ppu).max(MAX_PPUS).default([]),
    nuevas: z.array(nuevaPpu).max(MAX_PPUS).default([]),
  })
  .superRefine((v, ctx) => {
    const todas = [...v.asignar, ...v.nuevas.map((n) => n.ppu)];
    if (todas.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['asignar'], message: 'Marque o escriba alguna PPU' });
    }
    if (new Set(todas).size !== todas.length) {
      ctx.addIssue({ code: 'custom', path: ['nuevas'], message: 'Hay PPU repetidas' });
    }
  });

export type CrearContrato = z.output<typeof crearContratoSchema>;

export { ppuSchemas } from '../formulario-producto/comun.schemas.js';
export const crearSchemas = { body: datosSchema };
const id = z.coerce
  .number({ error: 'Registro no válido' })
  .int('Registro no válido')
  .positive('Registro no válido')
  .max(999_999_999_999, 'Registro no válido');
export const idSchemas = { params: z.object({ id }) };
export const modificarSchemas = { params: z.object({ id }), body: datosSchema };
export const contratoSchemas = { params: z.object({ nroOperacion }) };
export const crearContratoSchemas = {
  params: z.object({ nroOperacion }),
  body: crearContratoSchema,
};
export const rutSchemas = {
  params: z.object({ rut: z.string().trim().min(1).max(15) }),
};
