import { z } from 'zod';

/** Days of DiasSemana, in its order: one character per day, Monday first. */
export const DIAS_SEMANA = 7;

/** hh:mi:ss, the format spUpdateHorarios converts with style 108. */
const hora = (mensaje: string) =>
  z.string({ error: mensaje }).regex(/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/, mensaje);

export const horarioParamsSchemas = {
  params: z.object({ id: z.coerce.number().int().positive().max(999_999_999_999) }),
};

export const guardarHorarioSchemas = {
  ...horarioParamsSchemas,
  body: z
    .object({
      horaInicio: hora('Seleccione la hora de inicio'),
      horaFin: hora('Seleccione la hora de fin'),
      dias: z.array(z.boolean()).length(DIAS_SEMANA, 'Indique los 7 días de la semana'),
    })
    .strict(),
};

export type GuardarHorario = z.infer<typeof guardarHorarioSchemas.body>;
