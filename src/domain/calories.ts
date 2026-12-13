/**
 * Estimaciones de calorías, tiempo y composición corporal.
 * TODO son aproximaciones: sin pulsómetro el gasto real puede variar ±20–30 %.
 */

export type Sex = 'm' | 'f';

export interface Profile {
  sex?: Sex;
  birthYear?: number;
  heightCm?: number;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
}

/**
 * MET del entrenamiento de fuerza según el esfuerzo percibido (RPE 1–10).
 * Compendio de Actividades Físicas: pesas de esfuerzo ligero/moderado ≈ 3,5;
 * vigoroso ≈ 6,0.
 */
export function strengthMet(rpe?: number): number {
  if (rpe == null) return 5.0; // sin dato: moderado
  if (rpe <= 4) return 3.5;
  if (rpe <= 6) return 5.0;
  return 6.0;
}

/** MET de los ejercicios de cardio dentro de una sesión. */
export function cardioMet(exerciseId: string): number {
  if (/Running/i.test(exerciseId)) return 9.8;
  if (/Walking/i.test(exerciseId)) return 3.5;
  if (/Rope_Jumping/i.test(exerciseId)) return 11.8;
  if (/Jogging/i.test(exerciseId)) return 7.0;
  return 7.0;
}

export function ageFrom(birthYear: number | undefined, now = new Date()): number | undefined {
  if (!birthYear || birthYear < 1900) return undefined;
  return now.getFullYear() - birthYear;
}

/**
 * Metabolismo en reposo (kcal/día), fórmula de Mifflin-St Jeor.
 * Necesita sexo, edad, altura y peso; si falta algo devuelve null.
 */
export function restingKcalPerDay(p: Profile, weightKg: number | undefined, now = new Date()): number | null {
  const age = ageFrom(p.birthYear, now);
  if (!p.sex || !age || !p.heightCm || !weightKg) return null;
  return 10 * weightKg + 6.25 * p.heightCm - 5 * age + (p.sex === 'm' ? 5 : -161);
}

export interface CalorieEstimate {
  kcal: number;
  low: number;
  high: number;
  /** 'perfil' = usa tu metabolismo (sexo, edad, altura, peso); 'peso' = solo peso; 'generico' = peso supuesto de 75 kg. */
  method: 'perfil' | 'peso' | 'generico';
}

/**
 * kcal ≈ MET × (gasto en reposo por minuto) × minutos.
 * Con perfil completo se usa el metabolismo de Mifflin-St Jeor ("MET corregido");
 * si no, la aproximación clásica 1 MET ≈ 1 kcal/kg/h.
 */
export function estimateCalories(p: {
  durationMin: number;
  cardio: { exerciseId: string; minutes: number }[];
  rpe?: number;
  weightKg?: number;
  profile?: Profile;
  now?: Date;
}): CalorieEstimate {
  const cardioMin = Math.min(p.durationMin, p.cardio.reduce((n, c) => n + c.minutes, 0));
  const strengthMin = Math.max(0, p.durationMin - cardioMin);
  const metMinutes =
    strengthMin * strengthMet(p.rpe) + p.cardio.reduce((n, c) => n + cardioMet(c.exerciseId) * c.minutes, 0);

  const rmr = p.profile ? restingKcalPerDay(p.profile, p.weightKg, p.now) : null;
  let kcal: number;
  let method: CalorieEstimate['method'];
  if (rmr) {
    kcal = (metMinutes * rmr) / 1440;
    method = 'perfil';
  } else {
    const kg = p.weightKg ?? 75;
    kcal = (metMinutes * kg) / 60;
    method = p.weightKg ? 'peso' : 'generico';
  }
  const margin = method === 'perfil' ? 0.2 : 0.3;
  return {
    kcal: Math.round(kcal),
    low: Math.round(kcal * (1 - margin)),
    high: Math.round(kcal * (1 + margin)),
    method,
  };
}

/**
 * Duración estimada de un día de rutina (minutos): ~40 s por serie, los
 * descansos entre series, ~1,5 min para cambiar de ejercicio y 5 min de
 * calentamiento. En cardio, las "reps" son minutos.
 */
export function estimateSessionMinutes(
  items: { sets: number; repsMin: number; repsMax: number; restSec: number; isCardio?: boolean }[],
): number {
  if (items.length === 0) return 0;
  let sec = 5 * 60;
  items.forEach((it, i) => {
    if (it.isCardio) {
      sec += it.sets * ((it.repsMin + it.repsMax) / 2) * 60 + Math.max(0, it.sets - 1) * it.restSec;
    } else {
      sec += it.sets * 40 + Math.max(0, it.sets - 1) * it.restSec;
    }
    if (i < items.length - 1) sec += 90;
  });
  return Math.round(sec / 60);
}

/**
 * % de grasa corporal estimado con el método de la Marina de EE. UU.
 * (cintura, cuello y, en mujeres, cadera; en cm). null si faltan medidas.
 */
export function navyBodyFat(p: Profile): number | null {
  const { sex, heightCm: h, waistCm: w, neckCm: n, hipCm: hip } = p;
  if (!sex || !h || !w || !n) return null;
  let bf: number;
  if (sex === 'm') {
    if (w - n <= 0) return null;
    bf = 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450;
  } else {
    if (!hip || w + hip - n <= 0) return null;
    bf = 495 / (1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.221 * Math.log10(h)) - 450;
  }
  return bf > 2 && bf < 70 ? Math.round(bf * 10) / 10 : null;
}
