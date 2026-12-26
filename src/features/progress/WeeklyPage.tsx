/**
 * Diario semanal: totales de la semana, % de cambio frente a la anterior,
 * ejercicios en los que mejoraste y series por músculo (objetivo 10–20).
 */
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { useSettings } from '../../db/settings';
import { formatWeight } from '../../domain/units';
import {
  compareExercises, computeWeek, nextWeekStart, pctChange, prevWeekStart, weekStart, type MuscleOf,
} from '../../domain/weekly';
import { MUSCLES_ES } from '../../data/translations.es';
import BodyMap from '../../components/BodyMap';
import { Card } from '../../components/ui';
import { useExerciseMap } from '../exercises/library';
import ProgressTabs from './ProgressTabs';

const fmtDay = (t: number) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const fmtPct = (p: number) => `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;

/** Etiqueta de cambio: verde si mejora, roja si empeora. */
function Delta({ pct, invert = false }: { pct: number | null; invert?: boolean }) {
  if (pct == null) return <span className="text-xs text-muted">sin semana previa</span>;
  if (Math.abs(pct) < 0.5) return <span className="text-xs text-muted">= igual</span>;
  const good = invert ? pct < 0 : pct > 0;
  return (
    <span className={`text-xs font-semibold ${good ? 'text-accent' : 'text-danger'}`}>
      {pct > 0 ? '▲' : '▼'} {fmtPct(pct)}
    </span>
  );
}

function Stat({ label, value, delta }: { label: string; value: string; delta: ReactNode }) {
  return (
    <div className="rounded-2xl bg-surface p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
      {delta}
    </div>
  );
}

export default function WeeklyPage() {
  const [start, setStart] = useState(() => weekStart(Date.now()));
  const prevStart = prevWeekStart(start);
  const end = nextWeekStart(start);
  const isCurrent = start === weekStart(Date.now());
  const exercises = useExerciseMap();
  const { unit } = useSettings();

  const raw = useLiveQuery(async () => {
    const [logs, sessions, cardio, weights, firstLog] = await Promise.all([
      db.setLogs.where('date').between(prevStart, end, true, false).toArray(),
      db.sessions.where('startedAt').between(prevStart, end, true, false).toArray(),
      db.cardio.where('date').between(prevStart, end, true, false).toArray(),
      db.bodyweight.where('date').between(prevStart, end, true, false).toArray(),
      db.setLogs.orderBy('date').first(),
    ]);
    return { logs, sessions, cardio, weights, firstDate: firstLog?.date };
  }, [prevStart, end]);

  const data = useMemo(() => {
    if (!raw || !exercises) return null;
    const muscleOf: MuscleOf = (id) => {
      const e = exercises.get(id);
      return e && { primary: e.primaryMuscles, secondary: e.secondaryMuscles, isCardio: e.category === 'cardio' };
    };
    const ids = new Set(raw.sessions.map((s) => s.id));
    const cardioIn = (a: number, b: number) =>
      raw.cardio.filter((c) => c.date >= a && c.date < b).reduce((n, c) => n + c.durationMin, 0);
    const curr = computeWeek(start, raw.logs, ids, cardioIn(start, end), muscleOf);
    const prev = computeWeek(prevStart, raw.logs, ids, cardioIn(prevStart, start), muscleOf);
    const avg = (a: number, b: number) => {
      const w = raw.weights.filter((x) => x.date >= a && x.date < b);
      return w.length ? w.reduce((n, x) => n + x.kg, 0) / w.length : null;
    };
    return {
      curr, prev,
      highlights: compareExercises(curr, prev),
      weightNow: avg(start, end),
      weightPrev: avg(prevStart, start),
      firstDate: raw.firstDate,
    };
  }, [raw, exercises, start, end, prevStart]);

  const canGoBack = data?.firstDate != null && data.firstDate < start;
  const name = (id: string) => exercises?.get(id)?.name ?? id;

  return (
    <>
      <ProgressTabs />
      <div className="space-y-4 px-4 pb-6">
        {/* Navegación entre semanas */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStart(prevStart)}
            disabled={!canGoBack}
            className="grid h-11 w-11 place-items-center rounded-xl bg-surface text-xl disabled:opacity-30"
            aria-label="Semana anterior"
          >
            ‹
          </button>
          <div className="flex-1 text-center">
            <p className="font-semibold">{isCurrent ? 'Esta semana' : `Semana del ${fmtDay(start)}`}</p>
            <p className="text-xs text-muted">
              {fmtDay(start)} – {fmtDay(end - 1)} · comparada con la anterior
            </p>
          </div>
          <button
            onClick={() => setStart(end)}
            disabled={isCurrent}
            className="grid h-11 w-11 place-items-center rounded-xl bg-surface text-xl disabled:opacity-30"
            aria-label="Semana siguiente"
          >
            ›
          </button>
        </div>

        {data && data.curr.sets === 0 && data.curr.cardioMin === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">
            {isCurrent ? 'Aún no has entrenado esta semana. ¡A por ello!' : 'No hay entrenamientos registrados esta semana.'}
          </p>
        ) : (
          data && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Stat
                  label="Entrenamientos"
                  value={String(data.curr.sessions)}
                  delta={
                    <span className="text-xs text-muted">
                      semana anterior: {data.prev.sessions}
                    </span>
                  }
                />
                <Stat label="Series" value={String(data.curr.sets)} delta={<Delta pct={pctChange(data.curr.sets, data.prev.sets)} />} />
                <Stat
                  label="Volumen (peso × reps)"
                  value={formatWeight(data.curr.volumeKg, unit)}
                  delta={<Delta pct={pctChange(data.curr.volumeKg, data.prev.volumeKg)} />}
                />
                <Stat
                  label="Repeticiones"
                  value={data.curr.reps.toLocaleString('es-ES')}
                  delta={<Delta pct={pctChange(data.curr.reps, data.prev.reps)} />}
                />
                <Stat
                  label="Cardio"
                  value={`${Math.round(data.curr.cardioMin)} min`}
                  delta={<Delta pct={pctChange(data.curr.cardioMin, data.prev.cardioMin)} />}
                />
                <Stat
                  label="Peso corporal (media)"
                  value={data.weightNow != null ? formatWeight(data.weightNow, unit) : '—'}
                  delta={
                    data.weightNow != null && data.weightPrev != null ? (
                      <span className="text-xs text-muted tabular-nums">
                        {data.weightNow >= data.weightPrev ? '+' : '−'}
                        {formatWeight(Math.abs(data.weightNow - data.weightPrev), unit)} vs. anterior
                      </span>
                    ) : (
                      <Link to="/progreso/cuerpo" className="text-xs text-accent">Registrar peso</Link>
                    )
                  }
                />
              </div>

              {/* Lo destacado */}
              <Card>
                <h2 className="mb-2 font-semibold">Lo destacado</h2>
                {data.highlights.length === 0 ? (
                  <p className="text-sm text-muted">
                    Para comparar ejercicio por ejercicio, repite la semana que viene los de esta semana.
                  </p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {data.highlights.slice(0, 6).map((h) => {
                      const c = data.curr.exercises.get(h.exerciseId)!;
                      const p = data.prev.exercises.get(h.exerciseId)!;
                      const up = h.pct >= 0.5;
                      const down = h.pct <= -0.5;
                      return (
                        <li key={h.exerciseId} className="flex gap-2">
                          <span className={up ? 'text-accent' : down ? 'text-danger' : 'text-muted'}>
                            {up ? '▲' : down ? '▼' : '='}
                          </span>
                          <span>
                            {up ? 'Mejoraste ' : down ? 'Bajaste ' : 'Igual en '}
                            {(up || down) && <b>{fmtPct(Math.abs(h.pct)).replace(/^[+−]/, '')} </b>}
                            {(up || down) && 'en '}
                            <b>{name(h.exerciseId)}</b>
                            <span className="text-muted">
                              {h.kind === 'e1rm'
                                ? ` (1RM est. ${formatWeight(p.bestE1rmKg, unit)} → ${formatWeight(c.bestE1rmKg, unit)})`
                                : ` (${p.reps} → ${c.reps} reps)`}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              {/* Por ejercicio */}
              <Card>
                <h2 className="mb-2 font-semibold">Ejercicios de la semana</h2>
                <ul className="divide-y divide-line text-sm">
                  {[...data.curr.exercises.values()]
                    .sort((a, b) => b.sets - a.sets)
                    .map((e) => {
                      const p = data.prev.exercises.get(e.exerciseId);
                      const weighted = e.maxWeightKg > 0;
                      const pct = p ? (weighted && p.maxWeightKg > 0 ? pctChange(e.bestE1rmKg, p.bestE1rmKg) : pctChange(e.reps, p.reps)) : null;
                      return (
                        <li key={e.exerciseId} className="flex items-center gap-3 py-2">
                          <Link to={`/progreso/ejercicios/${encodeURIComponent(e.exerciseId)}`} className="min-w-0 flex-1">
                            <p className="truncate font-medium">{name(e.exerciseId)}</p>
                            <p className="text-xs tabular-nums text-muted">
                              {e.sets} {e.sets === 1 ? 'serie' : 'series'} · mejor:{' '}
                              {weighted ? `${formatWeight(e.bestSet.weightKg, unit)} × ${e.bestSet.reps}` : `${e.bestSet.reps} reps`}
                            </p>
                          </Link>
                          {p ? <Delta pct={pct} /> : <span className="text-xs text-muted">nuevo</span>}
                        </li>
                      );
                    })}
                </ul>
              </Card>

              {/* Series por músculo */}
              {data.curr.sets > 0 && (
                <Card>
                  <h2 className="font-semibold">Series por músculo</h2>
                  <p className="mb-3 text-xs text-muted">
                    Referencia para ganar músculo: ~10–20 series semanales por grupo (principal = 1, secundario = 0,5).
                  </p>
                  <BodyMap sets={data.curr.muscleSets} full={20} showList={false} />
                  <ul className="mt-4 space-y-2">
                    {Object.entries(data.curr.muscleSets)
                      .sort((a, b) => b[1] - a[1])
                      .map(([m, n]) => {
                        const status = n < 10 ? 'bajo' : n > 20 ? 'alto' : 'ok';
                        return (
                          <li key={m} className="text-sm">
                            <div className="flex justify-between">
                              <span>{MUSCLES_ES[m] ?? m}</span>
                              <span className="tabular-nums text-muted">
                                {n.toLocaleString('es-ES', { maximumFractionDigits: 1 })}
                                {status === 'bajo' && ' · por debajo de 10'}
                                {status === 'alto' && ' · más de 20'}
                              </span>
                            </div>
                            {/* Barra con la franja 10–20 marcada */}
                            <div className="relative mt-1 h-2 rounded-full bg-surface-2">
                              <div className="absolute inset-y-0 rounded-full bg-line" style={{ left: '40%', width: '40%' }} />
                              <div
                                className={`absolute inset-y-0 left-0 rounded-full ${status === 'ok' ? 'bg-accent' : 'bg-accent/50'}`}
                                style={{ width: `${Math.min(100, (n / 25) * 100)}%` }}
                              />
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                  <p className="mt-2 text-xs text-muted">La franja gris marca el rango de 10 a 20 series.</p>
                </Card>
              )}
            </>
          )
        )}
      </div>
    </>
  );
}
