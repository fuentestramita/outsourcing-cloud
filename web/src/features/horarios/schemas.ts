import { z } from 'zod';
import type { Opcion } from '../../shared/ui/form';

/** Answer of GET /api/horarios. */
export const horarioSchema = z.object({
  id: z.number(),
  usuario: z.string(),
  nombre: z.string(),
  /** hh:mm:ss, or empty when the user has none. */
  horaInicio: z.string(),
  horaFin: z.string(),
  /** One value per day, Monday first. */
  dias: z.array(z.boolean()),
});

export type Horario = z.infer<typeof horarioSchema>;

export const listaHorariosSchema = z.object({ items: z.array(horarioSchema) });

/** Body of PUT /api/horarios/:id. */
export interface GuardarHorario {
  horaInicio: string;
  horaFin: string;
  dias: boolean[];
}

/** Days in DiasSemana order, with the texts of horariosUsuarios.asp. */
export const DIAS: readonly string[] = [
  'Lunes',
  'Martes',
  'Miercoles',
  'Jueves',
  'Viernes',
  'Sabado',
  'Domingo',
];

export const OPCIONES_DIAS: Opcion<string>[] = DIAS.map((dia, i) => ({
  value: String(i),
  label: dia,
}));

/** Last second of the day: the ASP offers it only as end hour. */
export const FIN_DEL_DIA = '23:59:59';

const dosDigitos = (n: number) => String(n).padStart(2, '0');

/** Every half hour of the day, as the lists of horariosUsuarios.asp (hh:mm:ss). */
const MEDIAS_HORAS = Array.from(
  { length: 48 },
  (_, i) => `${dosDigitos(Math.floor(i / 2))}:${i % 2 === 0 ? '00' : '30'}:00`,
);

const etiquetaHora = (hora: string) => (hora.endsWith(':00') ? hora.slice(0, 5) : hora);

/**
 * Options of an hour list. A stored hour that is not a half hour is added, so opening a user
 * never changes their schedule.
 */
export function opcionesHora(fin: boolean, actual: string): Opcion<string>[] {
  const horas = fin ? [...MEDIAS_HORAS, FIN_DEL_DIA] : MEDIAS_HORAS;
  const todas = actual && !horas.includes(actual) ? [...horas, actual].sort() : horas;
  return todas.map((hora) => ({ value: hora, label: etiquetaHora(hora) }));
}

export const horarioFormSchema = z.object({
  usuario: z.number({ error: 'Seleccione un usuario' }),
  horaInicio: z.string().min(1, 'Seleccione la hora de inicio'),
  horaFin: z.string().min(1, 'Seleccione la hora de fin'),
  /** Indexes of the checked days, as strings ('0' = Lunes). */
  dias: z.array(z.string()),
});

export type HorarioForm = z.infer<typeof horarioFormSchema>;

export const diasMarcados = (dias: readonly boolean[]) =>
  dias.flatMap((marcado, i) => (marcado ? [String(i)] : []));

export const aDiasSemana = (marcados: readonly string[]) =>
  DIAS.map((_, i) => marcados.includes(String(i)));
