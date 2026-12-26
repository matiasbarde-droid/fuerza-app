/**
 * Medidas corporales (siempre en cm): qué se mide, cómo medirlo y cálculos de
 * progreso. Sin dependencias de React ni de la base de datos.
 */
import { navyBodyFat, type Profile } from './calories';

export const MEASURE_KEYS = [
  'neck', 'shoulders', 'chest', 'arm', 'forearm', 'waist', 'hip', 'thigh', 'calf',
] as const;
export type MeasureKey = (typeof MEASURE_KEYS)[number];
export type MeasureValues = Partial<Record<MeasureKey, number>>;

/** Medidas tomadas un mismo día (solo las que se anotaron). */
export interface Measurement {
  id: string;
  date: number;
  values: MeasureValues;
}

export interface MeasureDef {
  label: string;
  /** Rango aceptado en cm, para detectar errores al escribir. */
  min: number;
  max: number;
  /** Dónde va la cinta, en una frase. */
  where: string;
  steps: string[];
  mistake: string;
}

export const MEASURES: Record<MeasureKey, MeasureDef> = {
  neck: {
    label: 'Cuello',
    min: 20,
    max: 70,
    where: 'Justo debajo de la nuez.',
    steps: [
      'Mira al frente, con los hombros relajados.',
      'Rodea el cuello justo debajo de la nuez.',
      'Deja la cinta un poco más baja por delante que por detrás.',
    ],
    mistake: 'Tensar o hinchar el cuello: suma centímetros que no son reales.',
  },
  shoulders: {
    label: 'Hombros',
    min: 70,
    max: 200,
    where: 'Alrededor de ambos hombros, por la parte más ancha.',
    steps: [
      'De pie, con los brazos colgando a los lados.',
      'Pasa la cinta por la parte más saliente de los dos hombros, por encima de los brazos.',
      'Comprueba en el espejo que la cinta esté horizontal también por la espalda.',
    ],
    mistake: 'Medirse sin ayuda: es la medida más difícil de tomar a solas. Si puedes, pide que te la tomen.',
  },
  chest: {
    label: 'Pecho',
    min: 50,
    max: 200,
    where: 'A la altura de los pezones, por debajo de las axilas.',
    steps: [
      'Levanta los brazos, rodea el pecho con la cinta y baja los brazos.',
      'Coloca la cinta a la altura de los pezones y horizontal por la espalda.',
      'Lee la medida al terminar de soltar el aire, sin forzar.',
    ],
    mistake: 'Medir con el pecho inflado: puede añadir varios centímetros.',
  },
  arm: {
    label: 'Brazo',
    min: 15,
    max: 70,
    where: 'En el punto medio entre el hombro y el codo.',
    steps: [
      'Deja el brazo colgando y relajado.',
      'Busca la mitad entre el hueso del hombro y la punta del codo.',
      'Rodea el brazo en ese punto, con la cinta horizontal.',
    ],
    mistake: 'Medir un día relajado y otro contrayendo el bíceps: no se pueden comparar.',
  },
  forearm: {
    label: 'Antebrazo',
    min: 12,
    max: 60,
    where: 'En la parte más gruesa, un poco por debajo del codo.',
    steps: [
      'Deja el brazo colgando, con la mano abierta y relajada.',
      'Sube y baja la cinta hasta encontrar la parte más gruesa.',
      'Lee la medida sin cerrar el puño.',
    ],
    mistake: 'Apretar el puño al sujetar la cinta.',
  },
  waist: {
    label: 'Cintura',
    min: 40,
    max: 200,
    where: 'A la altura del ombligo.',
    steps: [
      'De pie, con el abdomen relajado y los pies juntos.',
      'Rodea la cintura a la altura del ombligo, con la cinta horizontal.',
      'Suelta el aire con normalidad y lee la medida.',
    ],
    mistake: 'Meter la barriga, o medir por donde va el cinturón (queda más abajo).',
  },
  hip: {
    label: 'Cadera',
    min: 50,
    max: 200,
    where: 'En la parte más ancha de los glúteos.',
    steps: [
      'De pie, con los pies juntos.',
      'Ponte de lado frente al espejo y busca la parte más saliente de los glúteos.',
      'Rodea la cadera en ese punto, con la cinta horizontal.',
    ],
    mistake: 'Medir a la altura de los huesos de la cadera, que queda demasiado arriba.',
  },
  thigh: {
    label: 'Muslo',
    min: 25,
    max: 120,
    where: 'En el punto medio entre la ingle y la rodilla.',
    steps: [
      'De pie, con los pies algo separados y el peso repartido en las dos piernas.',
      'Busca la mitad entre el pliegue de la ingle y el borde de arriba de la rodilla.',
      'Rodea el muslo en ese punto, sin contraerlo.',
    ],
    mistake: 'Cargar el peso en la pierna que mides: el músculo se tensa y cambia la medida.',
  },
  calf: {
    label: 'Pantorrilla',
    min: 18,
    max: 80,
    where: 'En la parte más gruesa de la pantorrilla.',
    steps: [
      'De pie, con los dos talones apoyados en el suelo.',
      'Sube y baja la cinta hasta encontrar la parte más gruesa.',
      'Lee la medida con la pierna relajada.',
    ],
    mistake: 'Ponerse de puntillas o apoyarse más en una pierna.',
  },
};

/** Consejos que valen para todas las medidas. */
export const GENERAL_TIPS = [
  'Usa una cinta métrica flexible, de costura. Si no tienes, rodea la zona con un cordel y mídelo con una regla.',
  'La cinta debe tocar la piel sin hundirla, y quedar horizontal en todo el contorno.',
  'Mídete siempre en las mismas condiciones: por la mañana, antes de comer y sin haber entrenado.',
  'En brazos y piernas, mide siempre el mismo lado.',
  'Mide dos veces y anota el promedio. Si difieren más de 1 cm, repite.',
  'Con una vez cada 2–4 semanas basta: los cambios de un día para otro suelen ser agua o error de medida.',
];

/** Dónde medir según la persona: la fórmula de % de grasa usa otra cintura en mujeres. */
export function measureInfo(key: MeasureKey, sex?: Profile['sex']): MeasureDef {
  const def = MEASURES[key];
  if (key !== 'waist' || sex !== 'f') return def;
  return {
    ...def,
    where: 'En la parte más estrecha, por encima del ombligo.',
    steps: [def.steps[0], 'Rodea la cintura por la parte más estrecha, con la cinta horizontal.', def.steps[2]],
  };
}

export interface MetricPoint {
  id: string;
  date: number;
  value: number;
}

/** Historial de una medida, de la más antigua a la más reciente. */
export function measureSeries(all: Measurement[], key: MeasureKey): MetricPoint[] {
  return all
    .filter((m) => m.values[key] != null)
    .map((m) => ({ id: m.id, date: m.date, value: m.values[key]! }))
    .sort((a, b) => a.date - b.date);
}

/** Último valor conocido de cada medida (pueden venir de días distintos). */
export function latestValues(all: Measurement[]): MeasureValues {
  const out: MeasureValues = {};
  for (const m of [...all].sort((a, b) => a.date - b.date)) Object.assign(out, m.values);
  return out;
}

const toProfile = (p: Profile, v: MeasureValues): Profile => ({
  ...p,
  waistCm: v.waist ?? p.waistCm,
  neckCm: v.neck ?? p.neckCm,
  hipCm: v.hip ?? p.hipCm,
});

/** % de grasa estimado con las últimas medidas conocidas. */
export function currentBodyFat(profile: Profile, all: Measurement[]): number | null {
  return navyBodyFat(toProfile(profile, latestValues(all)));
}

/**
 * Evolución del % de grasa: un punto por cada día en que se midió cintura,
 * cuello o cadera. Lo que falte ese día se toma de la última medida anterior.
 */
export function bodyFatSeries(profile: Profile, all: Measurement[]): MetricPoint[] {
  const base: Profile = { sex: profile.sex, heightCm: profile.heightCm };
  const known: MeasureValues = {};
  const out: MetricPoint[] = [];
  for (const m of [...all].sort((a, b) => a.date - b.date)) {
    Object.assign(known, m.values);
    if (m.values.waist == null && m.values.neck == null && m.values.hip == null) continue;
    const value = navyBodyFat(toProfile(base, known));
    if (value != null) out.push({ id: m.id, date: m.date, value });
  }
  return out;
}

/**
 * Versiones anteriores guardaban cintura, cuello y cadera en el perfil, sin
 * fecha. Las extrae para convertirlas en el primer registro del historial.
 */
export function splitLegacyProfile(p: Profile | undefined): { profile: Profile | undefined; values: MeasureValues } {
  if (!p) return { profile: p, values: {} };
  const { waistCm, neckCm, hipCm, ...profile } = p;
  const values: MeasureValues = {};
  if (waistCm) values.waist = waistCm;
  if (neckCm) values.neck = neckCm;
  if (hipCm) values.hip = hipCm;
  return { profile, values };
}
