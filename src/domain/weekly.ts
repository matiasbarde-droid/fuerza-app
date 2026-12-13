/**
 * Diario semanal: totales de la semana (lunes a domingo), comparación con la
 * semana anterior y series por grupo muscular.
 */
import { estimate1RM } from './progression';

export const DAY_MS = 86_400_000;

/** Lunes 00:00 (hora local) de la semana que contiene `ts`. */
export function weekStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // lunes = 0
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

/** Inicio de la semana siguiente (respeta cambios de horario). */
export function nextWeekStart(start: number): number {
  const d = new Date(start);
  d.setDate(d.getDate() + 7);
  return d.getTime();
}

export function prevWeekStart(start: number): number {
  const d = new Date(start);
  d.setDate(d.getDate() - 7);
  return d.getTime();
}

export interface LogLike {
  sessionId: string;
  exerciseId: string;
  date: number;
  weightKg: number;
  reps: number;
}

export interface ExerciseWeek {
  exerciseId: string;
  sets: number;
  reps: number;
  volumeKg: number;
  maxWeightKg: number;
  bestE1rmKg: number;
  bestSet: { weightKg: number; reps: number };
}

export interface WeekStats {
  start: number;
  sessions: number;
  sets: number;
  reps: number;
  volumeKg: number;
  cardioMin: number;
  exercises: Map<string, ExerciseWeek>;
  /** Series por músculo: principal cuenta 1, secundario 0,5. */
  muscleSets: Record<string, number>;
}

export type MuscleOf = (exerciseId: string) => { primary: string[]; secondary: string[]; isCardio?: boolean } | undefined;

export function computeWeek(
  start: number,
  logs: LogLike[],
  sessionIds: Set<string>,
  cardioMinutes: number,
  muscleOf: MuscleOf,
): WeekStats {
  const end = nextWeekStart(start);
  const inWeek = logs.filter((l) => l.date >= start && l.date < end);
  const exercises = new Map<string, ExerciseWeek>();
  const muscleSets: Record<string, number> = {};
  let sets = 0, reps = 0, volumeKg = 0, cardioInSessions = 0;

  for (const l of inWeek) {
    const m = muscleOf(l.exerciseId);
    if (m?.isCardio) {
      cardioInSessions += l.reps; // en cardio las reps son minutos
      continue;
    }
    sets++;
    reps += l.reps;
    volumeKg += l.weightKg * l.reps;
    const e = exercises.get(l.exerciseId) ?? {
      exerciseId: l.exerciseId, sets: 0, reps: 0, volumeKg: 0, maxWeightKg: 0, bestE1rmKg: 0,
      bestSet: { weightKg: 0, reps: 0 },
    };
    e.sets++;
    e.reps += l.reps;
    e.volumeKg += l.weightKg * l.reps;
    e.maxWeightKg = Math.max(e.maxWeightKg, l.weightKg);
    const e1 = estimate1RM(l.weightKg, l.reps);
    if (e1 > e.bestE1rmKg || (e.bestE1rmKg === 0 && l.reps > e.bestSet.reps)) {
      e.bestE1rmKg = e1;
      e.bestSet = { weightKg: l.weightKg, reps: l.reps };
    }
    exercises.set(l.exerciseId, e);
    for (const mu of m?.primary ?? []) muscleSets[mu] = (muscleSets[mu] ?? 0) + 1;
    for (const mu of m?.secondary ?? []) muscleSets[mu] = (muscleSets[mu] ?? 0) + 0.5;
  }

  return {
    start,
    sessions: new Set(inWeek.map((l) => l.sessionId).filter((id) => sessionIds.has(id))).size,
    sets, reps, volumeKg,
    cardioMin: cardioMinutes + cardioInSessions,
    exercises, muscleSets,
  };
}

/** % de cambio (null si no hay base para comparar). */
export function pctChange(curr: number, prev: number): number | null {
  if (!prev || !Number.isFinite(prev)) return null;
  return ((curr - prev) / prev) * 100;
}

export interface Highlight {
  exerciseId: string;
  /** Mejora del 1RM estimado (con peso) o de reps totales (peso corporal), en %. */
  pct: number;
  kind: 'e1rm' | 'reps';
}

/** Ejercicios hechos en ambas semanas, ordenados de mayor a menor mejora. */
export function compareExercises(curr: WeekStats, prev: WeekStats): Highlight[] {
  const out: Highlight[] = [];
  for (const [id, e] of curr.exercises) {
    const p = prev.exercises.get(id);
    if (!p) continue;
    const weighted = e.maxWeightKg > 0 && p.maxWeightKg > 0;
    const pct = weighted ? pctChange(e.bestE1rmKg, p.bestE1rmKg) : pctChange(e.reps, p.reps);
    if (pct != null) out.push({ exerciseId: id, pct, kind: weighted ? 'e1rm' : 'reps' });
  }
  return out.sort((a, b) => b.pct - a.pct);
}
