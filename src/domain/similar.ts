/**
 * Ejercicios similares para reemplazar uno: los que trabajan los mismos
 * músculos, priorizando el mismo equipamiento (o el que ya usas en la rutina).
 */

/** Campos mínimos que necesita el cálculo (compatible con Exercise de la biblioteca). */
export interface SimilarCandidate {
  id: string;
  name: string;
  nameEn: string | null;
  equipment: string | null;
  category: string | null;
  mechanic: string | null;
  level: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  custom: boolean;
}

const NON_STRENGTH = new Set(['stretching', 'cardio', 'plyometrics']);
/** Técnicas muy específicas: solo se sugieren para reemplazar otra igual. */
const SPECIALIZED = new Set(['olympic weightlifting', 'strongman']);

/** Puntuación de parecido (0 = no sirve como reemplazo). */
export function similarityScore(
  target: SimilarCandidate,
  c: SimilarCandidate,
  preferEquipment: Set<string> = new Set(),
): number {
  if (c.id === target.id) return 0;
  const primaryOverlap = c.primaryMuscles.filter((m) => target.primaryMuscles.includes(m)).length;
  if (primaryOverlap === 0) return 0;
  // Un ejercicio de fuerza no se cambia por un estiramiento o cardio (y al revés).
  const targetStrength = !NON_STRENGTH.has(target.category ?? '');
  const candStrength = !NON_STRENGTH.has(c.category ?? '');
  if (targetStrength !== candStrength) return 0;
  if (SPECIALIZED.has(c.category ?? '') && c.category !== target.category) return 0;

  let score = primaryOverlap * 3;
  const samePrimarySet =
    c.primaryMuscles.length === target.primaryMuscles.length &&
    c.primaryMuscles.every((m) => target.primaryMuscles.includes(m));
  if (samePrimarySet) score += 2;
  const targetAll = [...target.primaryMuscles, ...target.secondaryMuscles];
  score += 0.5 * c.secondaryMuscles.filter((m) => targetAll.includes(m)).length;
  // Poco peso al mismo equipamiento: si reemplazas, a menudo es porque está ocupado.
  if (c.equipment && c.equipment === target.equipment) score += 0.5;
  if (c.equipment && preferEquipment.has(c.equipment)) score += 1;
  if (c.mechanic && c.mechanic === target.mechanic) score += 0.5;
  if (c.nameEn) score += 1.5; // ejercicios comunes (traducidos)
  if (c.custom) score += 0.5; // los tuyos
  if (c.level === 'expert') score -= 0.5;
  return score;
}

export function similarExercises<T extends SimilarCandidate>(
  target: T,
  all: T[],
  opts: { limit?: number; preferEquipment?: Iterable<string> } = {},
): T[] {
  const prefer = new Set(opts.preferEquipment ?? []);
  const limit = opts.limit ?? 8;
  const ranked = all
    .map((c) => ({ c, s: similarityScore(target, c, prefer) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.c.name.localeCompare(b.c.name, 'es'));
  // Variedad: como mucho 3 sugerencias por tipo de equipamiento.
  const perEquipment = new Map<string, number>();
  const out: T[] = [];
  for (const { c } of ranked) {
    const k = c.equipment ?? '-';
    if ((perEquipment.get(k) ?? 0) >= 3) continue;
    perEquipment.set(k, (perEquipment.get(k) ?? 0) + 1);
    out.push(c);
    if (out.length === limit) break;
  }
  return out;
}
