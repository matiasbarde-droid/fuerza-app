/**
 * Resumen de una sesión terminada: tiempo (real vs. estimado), esfuerzo,
 * calorías estimadas y mapa corporal de los músculos trabajados.
 */
import { Link } from 'react-router-dom';
import type { Session, SetLog } from '../../db/db';
import { setSessionRpe } from '../../db/session';
import { useSettings } from '../../db/settings';
import { useBodyWeights } from '../../db/history';
import { estimateCalories } from '../../domain/calories';
import { formatWeight } from '../../domain/units';
import BodyMap, { muscleSetsFrom } from '../../components/BodyMap';
import { Card } from '../../components/ui';
import { formatClock } from '../../lib/hooks';
import { useExerciseMap } from '../exercises/library';

/** Esfuerzo percibido: 4 niveles fáciles de elegir (valor RPE 1–10 guardado). */
const EFFORT = [
  { rpe: 4, label: 'Suave', hint: 'Podría haber hecho mucho más' },
  { rpe: 6, label: 'Moderado', hint: 'Exigente pero cómodo' },
  { rpe: 8, label: 'Duro', hint: 'Cerca del fallo (1–3 reps en reserva)' },
  { rpe: 10, label: 'Al límite', hint: 'Al fallo o casi' },
];

export default function SessionInsights({ session, logs }: { session: Session; logs: SetLog[] }) {
  const settings = useSettings();
  const exercises = useExerciseMap();
  const weights = useBodyWeights();

  const durationMin = ((session.endedAt ?? session.startedAt) - session.startedAt) / 60000;
  const isCardio = (id: string) => exercises?.get(id)?.category === 'cardio';
  const strengthLogs = logs.filter((l) => !isCardio(l.exerciseId));
  const cardio = logs.filter((l) => isCardio(l.exerciseId)).map((l) => ({ exerciseId: l.exerciseId, minutes: l.reps }));
  const volume = strengthLogs.reduce((v, l) => v + l.weightKg * l.reps, 0);

  // Peso: el registro más cercano anterior a la sesión (o el último).
  const weightKg =
    weights?.filter((w) => w.date <= (session.endedAt ?? session.startedAt)).at(-1)?.kg ?? weights?.at(-1)?.kg;
  const cal = estimateCalories({ durationMin, cardio, rpe: session.rpe, weightKg, profile: settings.profile });

  const muscleSets = muscleSetsFrom(strengthLogs, (id) => {
    const e = exercises?.get(id);
    return e ? { primary: e.primaryMuscles, secondary: e.secondaryMuscles } : undefined;
  });

  const diff = session.estimatedMin ? Math.round(durationMin - session.estimatedMin) : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Card className="px-2">
          <p className="text-xs text-muted">Duración</p>
          <p className="text-lg font-bold tabular-nums">{formatClock(durationMin * 60)}</p>
          {session.estimatedMin ? (
            <p className="text-[11px] text-muted">estimado {session.estimatedMin} min</p>
          ) : null}
        </Card>
        <Card className="px-2">
          <p className="text-xs text-muted">Series</p>
          <p className="text-lg font-bold tabular-nums">{strengthLogs.length}</p>
        </Card>
        <Card className="px-2">
          <p className="text-xs text-muted">Volumen</p>
          <p className="text-lg font-bold tabular-nums">{formatWeight(volume, settings.unit)}</p>
        </Card>
      </div>
      {diff != null && Math.abs(diff) >= 5 && (
        <p className="text-center text-xs text-muted">
          {diff > 0 ? `Tardaste ${diff} min más de lo estimado (descansos más largos de lo previsto).` : `Terminaste ${-diff} min antes de lo estimado.`}
        </p>
      )}

      <Card>
        <h2 className="mb-2 font-semibold">¿Qué tan duro fue?</h2>
        <div className="grid grid-cols-2 gap-2">
          {EFFORT.map((e) => (
            <button
              key={e.rpe}
              onClick={() => setSessionRpe(session.id, session.rpe === e.rpe ? undefined : e.rpe)}
              aria-pressed={session.rpe === e.rpe}
              className={`rounded-xl p-3 text-left ${session.rpe === e.rpe ? 'bg-accent text-accent-ink' : 'bg-surface-2'}`}
            >
              <span className="block font-semibold">{e.label}</span>
              <span className={`block text-xs ${session.rpe === e.rpe ? 'opacity-80' : 'text-muted'}`}>{e.hint}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="font-semibold">Calorías estimadas</h2>
        <p className="mt-1 text-3xl font-bold tabular-nums">≈ {cal.kcal.toLocaleString('es-ES')} kcal</p>
        <p className="text-sm tabular-nums text-muted">
          Rango probable: {cal.low}–{cal.high} kcal
        </p>
        <p className="mt-2 text-xs text-muted">
          {cal.method === 'perfil' && 'Calculado con tu metabolismo (sexo, edad, altura y peso), la duración y el esfuerzo.'}
          {cal.method === 'peso' && 'Calculado con tu peso, la duración y el esfuerzo. '}
          {cal.method === 'generico' && 'Sin tu peso se asume 75 kg. '}
          {cal.method !== 'perfil' && (
            <Link to="/ajustes" className="font-semibold text-accent">
              Completa tu perfil para afinarlo.
            </Link>
          )}
          {session.rpe == null && ' Indica el esfuerzo arriba para mayor precisión.'}
        </p>
        <p className="mt-2 rounded-lg bg-surface-2 p-2 text-xs text-muted">
          Es solo un estimado (valores MET del Compendio de Actividades Físicas). Sin pulsómetro, el gasto real puede variar
          un ±20–30 %.
        </p>
      </Card>

      {strengthLogs.length > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">Músculos trabajados</h2>
          <BodyMap sets={muscleSets} full={6} />
          <p className="mt-2 text-xs text-muted">Series por músculo: principal = 1, secundario = 0,5.</p>
        </Card>
      )}
    </div>
  );
}
