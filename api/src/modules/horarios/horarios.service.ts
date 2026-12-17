import { NotFoundError } from '../../shared/errors.js';
import type { HorarioRow, HorariosRepository } from './horarios.repository.js';
import { DIAS_SEMANA, type GuardarHorario } from './horarios.schemas.js';

export interface Horario {
  id: number;
  usuario: string;
  nombre: string;
  /** hh:mm:ss, or empty when the user has none. */
  horaInicio: string;
  horaFin: string;
  /** One value per day, Monday first. */
  dias: boolean[];
}

/** DiasSemana may be NULL or shorter than a week: the missing days have no access. */
const aDias = (diasSemana: string | null) =>
  Array.from({ length: DIAS_SEMANA }, (_, i) => diasSemana?.charAt(i) === '1');

const aHorario = (r: HorarioRow): Horario => ({
  id: r.UserID,
  usuario: r.UserName?.trim() ?? '',
  nombre: r.Nombre?.trim() ?? '',
  horaInicio: r.HoraInicio ?? '',
  horaFin: r.HoraFin ?? '',
  dias: aDias(r.DiasSemana),
});

export function createHorariosService(repository: HorariosRepository) {
  return {
    async lista(): Promise<{ items: Horario[] }> {
      const rows = await repository.lista();
      return { items: rows.map(aHorario) };
    },

    /** Only enabled users, the ones the screen lists (spUpdateHorarios accepts any UserID). */
    async guardar(usuarioId: number, horario: GuardarHorario): Promise<void> {
      const rows = await repository.lista();
      if (!rows.some((r) => r.UserID === usuarioId)) {
        throw new NotFoundError('Usuario no encontrado');
      }
      await repository.guardar(usuarioId, {
        horaInicio: horario.horaInicio,
        horaFin: horario.horaFin,
        dias: horario.dias.map((dia) => (dia ? '1' : '0')).join(''),
      });
    },
  };
}

export type HorariosService = ReturnType<typeof createHorariosService>;
