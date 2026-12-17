import { z } from 'zod';
import { esRutValido, formatearRut } from '../../shared/rut.js';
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

/**
 * RUT as the ASP fields take it (13 characters). A valid one is formatted; another one is kept as
 * typed: the ASP only warned on blur and saved it anyway, and stored data have such RUTs.
 */
const rut = texto(13).transform((v) => (esRutValido(v) ? formatearRut(v) : v));

export const datosSchema = z.strictObject({
  anoFiltro,
  nroOperacion: texto(15),
  ppu,
  ppuDv,
  origen: texto(10),
  rutPropietario: rut,
  razonSocialPropietario: texto(255),
  tituloMeraTenenciaId: idOpcional,
  calidadMeroTenedorId: idOpcional,
  rutMeroTenedor: rut,
  rutSolicitante: rut,
  telefonoSolicitante: texto(20),
  tipoDocumentoId: idOpcional,
  naturalezaDocumentoId: idOpcional,
  nroDocumento: numero(15),
  fechaDocumento: fecha,
  lugarDocumentoId: idOpcional,
  notarioId: idOpcional,
  fechaIngresoRnvm: fecha,
  folio: numero(10),
  estadoId: idOpcional,
  anulaEnvioRegistro: z.boolean().default(false),
  fechaAnotacion: fecha,
  fechaRecepcionBanco: fecha,
  observaciones: texto(1024),
  correlativo: numero(9),
  observacionesLimbo,
  enviarRegistro: z.boolean().default(false),
});

export type DatosReingresoMeraTenencia = z.output<typeof datosSchema>;

export { ppuSchemas } from '../formulario-producto/comun.schemas.js';
export const crearSchemas = { body: datosSchema };
export const modificarSchemas = { params: z.object({ ppu }), body: datosSchema };
