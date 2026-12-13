import { describe, expect, it } from 'vitest';
import { similarExercises, type SimilarCandidate } from './similar';
import { estimateCalories, estimateSessionMinutes, navyBodyFat, restingKcalPerDay } from './calories';
import { compareExercises, computeWeek, pctChange, weekStart, nextWeekStart } from './weekly';

const ex = (id: string, primary: string[], equipment: string | null, extra: Partial<SimilarCandidate> = {}): SimilarCandidate => ({
  id, name: id, nameEn: id, equipment, category: 'strength', mechanic: 'compound', level: 'beginner',
  primaryMuscles: primary, secondaryMuscles: [], custom: false, ...extra,
});

describe('ejercicios similares', () => {
  const bench = ex('Bench', ['chest'], 'barbell', { secondaryMuscles: ['triceps'] });
  const all = [
    bench,
    ex('DB_Press', ['chest'], 'dumbbell', { secondaryMuscles: ['triceps'] }),
    ex('Pushups', ['chest'], 'body only'),
    ex('Incline_BB', ['chest'], 'barbell'),
    ex('Squat', ['quadriceps'], 'barbell'),
    ex('Chest_Stretch', ['chest'], null, { category: 'stretching' }),
  ];

  it('solo mismos músculos, sin el propio ni estiramientos', () => {
    const ids = similarExercises(bench, all).map((e) => e.id);
    expect(ids).not.toContain('Bench');
    expect(ids).not.toContain('Squat');
    expect(ids).not.toContain('Chest_Stretch');
    expect(ids.slice(0, 2).sort()).toEqual(['DB_Press', 'Incline_BB']); // los más parecidos primero
  });

  it('excluye halterofilia y limita 3 por equipamiento', () => {
    const many = [bench, ...['a', 'b', 'c', 'd'].map((x) => ex('BB_' + x, ['chest'], 'barbell')), ex('Clean', ['chest'], 'barbell', { category: 'olympic weightlifting' })];
    const ids = similarExercises(bench, many).map((e) => e.id);
    expect(ids).toHaveLength(3);
    expect(ids).not.toContain('Clean');
  });

  it('prioriza el equipamiento que usas', () => {
    const ids = similarExercises(bench, all, { preferEquipment: ['body only'] }).map((e) => e.id);
    expect(ids.indexOf('Pushups')).toBeLessThan(ids.indexOf('DB_Press'));
  });
});

describe('calorías y tiempo', () => {
  it('Mifflin-St Jeor', () => {
    // hombre, 30 años, 180 cm, 80 kg → 10·80 + 6,25·180 − 5·30 + 5 = 1780
    expect(restingKcalPerDay({ sex: 'm', birthYear: 1996, heightCm: 180 }, 80, new Date(2026, 5, 1))).toBe(1780);
  });

  it('con perfil usa el metabolismo; sin perfil, el peso', () => {
    const base = { durationMin: 60, cardio: [], rpe: 6 };
    const perfil = estimateCalories({ ...base, weightKg: 80, profile: { sex: 'm', birthYear: 1996, heightCm: 180 }, now: new Date(2026, 5, 1) });
    expect(perfil.method).toBe('perfil');
    expect(perfil.kcal).toBe(Math.round((60 * 5 * 1780) / 1440)); // 371
    const peso = estimateCalories({ ...base, weightKg: 80 });
    expect(peso.method).toBe('peso');
    expect(peso.kcal).toBe(400); // 5 MET × 80 kg × 1 h
    expect(estimateCalories(base).method).toBe('generico');
  });

  it('el cardio de la sesión suma con su propio MET', () => {
    const solo = estimateCalories({ durationMin: 60, cardio: [], rpe: 6, weightKg: 80 });
    const conTrote = estimateCalories({ durationMin: 60, cardio: [{ exerciseId: 'Jogging_Treadmill', minutes: 20 }], rpe: 6, weightKg: 80 });
    expect(conTrote.kcal).toBeGreaterThan(solo.kcal);
  });

  it('duración estimada', () => {
    // 3 series × 40 s + 2 descansos × 90 s = 300 s; +5 min de calentamiento → 10 min
    expect(estimateSessionMinutes([{ sets: 3, repsMin: 8, repsMax: 12, restSec: 90 }])).toBe(10);
    expect(estimateSessionMinutes([])).toBe(0);
  });

  it('grasa corporal (Marina EE. UU.)', () => {
    const bf = navyBodyFat({ sex: 'm', heightCm: 178, waistCm: 90, neckCm: 38 });
    expect(bf).toBeGreaterThan(15);
    expect(bf).toBeLessThan(25);
    expect(navyBodyFat({ sex: 'f', heightCm: 165, waistCm: 75, neckCm: 33 })).toBeNull(); // falta cadera
  });
});

describe('semana', () => {
  it('la semana empieza en lunes', () => {
    const wed = new Date(2026, 11, 9, 15).getTime(); // miércoles 9 dic 2026
    expect(new Date(weekStart(wed)).getDate()).toBe(7);
    expect(new Date(weekStart(wed)).getDay()).toBe(1);
  });

  it('compara con la semana anterior', () => {
    const w1 = weekStart(new Date(2026, 11, 1).getTime());
    const w2 = nextWeekStart(w1);
    const muscles = () => ({ primary: ['quadriceps'], secondary: ['glutes'] });
    const logs = [
      { sessionId: 'a', exerciseId: 'Squat', date: w1 + 3600e3, weightKg: 100, reps: 5 },
      { sessionId: 'b', exerciseId: 'Squat', date: w2 + 3600e3, weightKg: 105, reps: 5 },
      { sessionId: 'b', exerciseId: 'Squat', date: w2 + 3700e3, weightKg: 105, reps: 5 },
    ];
    const ids = new Set(['a', 'b']);
    const prev = computeWeek(w1, logs, ids, 0, muscles);
    const curr = computeWeek(w2, logs, ids, 30, muscles);
    expect(curr.sets).toBe(2);
    expect(curr.muscleSets.quadriceps).toBe(2);
    expect(curr.muscleSets.glutes).toBe(1);
    expect(curr.cardioMin).toBe(30);
    const [h] = compareExercises(curr, prev);
    expect(h.pct).toBeCloseTo(5, 1); // 105 vs 100 a 5 reps → +5 %
    expect(pctChange(10, 0)).toBeNull();
  });
});
