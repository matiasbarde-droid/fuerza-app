/** Progreso → Cuerpo: registro de peso y medidas, gráfico e historial. */
import { useRef, useState } from 'react';
import {
  addBodyWeight, addMeasurements, deleteBodyWeight, deleteMeasure, useBodyWeights, useMeasurements,
} from '../../db/history';
import { useSettings } from '../../db/settings';
import { displayToKg, kgToDisplay } from '../../domain/units';
import {
  bodyFatSeries, MEASURE_KEYS, MEASURES, measureSeries,
  type MeasureKey, type MeasureValues, type MetricPoint,
} from '../../domain/measures';
import { parseDecimal } from '../../components/fields';
import { Icon } from '../../components/Icon';
import { Button, Card } from '../../components/ui';
import TrendChart from '../../components/TrendChart';
import MeasureGuide, { type GuideStep } from './MeasureGuide';
import ProgressTabs from './ProgressTabs';
import { fmtDay, isoToMs, todayISO } from './dateInput';

type Metric = 'weight' | 'fat' | MeasureKey;

const num = (v: number) => v.toLocaleString('es-ES', { maximumFractionDigits: 1 });
/** Cambio con signo ("+1,5", "−2", "0"). Sin colores: subir o bajar no es bueno ni malo en sí. */
function signed(v: number): string {
  const r = Math.round(v * 10) / 10;
  return r === 0 ? '0' : `${r > 0 ? '+' : '−'}${num(Math.abs(r))}`;
}

const fieldCls = 'flex h-12 items-center gap-2 rounded-xl bg-bg px-3 focus-within:ring-2 focus-within:ring-accent';
const inputCls = 'w-full min-w-0 bg-transparent font-bold outline-none placeholder:font-normal';

export default function BodyPage() {
  const weights = useBodyWeights();
  const measurements = useMeasurements();
  const { unit, profile } = useSettings();

  const [weight, setWeight] = useState('');
  const [texts, setTexts] = useState<Partial<Record<MeasureKey, string>>>({});
  const [date, setDate] = useState(todayISO);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [guide, setGuide] = useState<GuideStep>();
  const [metric, setMetric] = useState<Metric>('weight');
  const chartRef = useRef<HTMLDivElement>(null);

  // Todas las series, ya en la unidad que se muestra.
  const series = {
    weight: (weights ?? []).map((w): MetricPoint => ({ id: w.id, date: w.date, value: kgToDisplay(w.kg, unit) })),
    fat: bodyFatSeries(profile ?? {}, measurements ?? []),
  } as Record<Metric, MetricPoint[]>;
  for (const k of MEASURE_KEYS) series[k] = measureSeries(measurements ?? [], k);

  const labelOf = (m: Metric) => (m === 'weight' ? 'Peso' : m === 'fat' ? '% de grasa (estimado)' : MEASURES[m].label);
  const unitOf = (m: Metric) => (m === 'weight' ? unit : m === 'fat' ? '%' : 'cm');
  const lastText = (m: Metric) => {
    const last = series[m].at(-1);
    return last ? num(last.value) : undefined;
  };

  async function save() {
    const fail = (text: string) => setMsg({ ok: false, text });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayISO()) return fail('Elige una fecha válida.');

    let kg: number | undefined;
    if (weight.trim()) {
      const n = parseDecimal(weight);
      kg = n == null ? undefined : displayToKg(n, unit);
      if (kg == null || kg < 20 || kg > 350) return fail('Revisa el peso: no parece correcto.');
    }
    const values: MeasureValues = {};
    for (const k of MEASURE_KEYS) {
      const text = texts[k];
      if (!text?.trim()) continue;
      const n = parseDecimal(text);
      const { label, min, max } = MEASURES[k];
      if (n == null || n < min || n > max) return fail(`Revisa "${label}": debe estar entre ${min} y ${max} cm.`);
      values[k] = Math.round(n * 10) / 10;
    }
    const count = Object.keys(values).length;
    if (kg == null && count === 0) return fail('Escribe tu peso o al menos una medida.');

    try {
      const ms = isoToMs(date);
      if (kg != null) await addBodyWeight(kg, ms);
      if (count > 0) await addMeasurements(values, ms);
    } catch {
      return fail('No se pudo guardar. Inténtalo de nuevo.');
    }
    setWeight('');
    setTexts({});
    setMsg({ ok: true, text: 'Guardado.' });
  }

  function select(m: Metric) {
    setMetric(m);
    chartRef.current?.scrollIntoView({ block: 'center' });
  }

  const points = series[metric];
  const last = points.at(-1);
  const prev = points.at(-2);
  const withData = (['weight', 'fat', ...MEASURE_KEYS] as Metric[]).filter((m) => series[m].length > 0);

  return (
    <>
      <ProgressTabs />
      <div className="space-y-4 px-4 pb-6">
        <Card>
          <h2 className="mb-3 font-semibold">Registrar peso y medidas</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-muted">Peso</span>
              <span className={fieldCls}>
                <input value={weight} onChange={(e) => setWeight(e.target.value)} inputMode="decimal" placeholder={lastText('weight') ?? '78,5'} className={inputCls} />
                <span className="text-sm text-muted">{unit}</span>
              </span>
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-muted">Fecha</span>
              <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} className="h-12 w-full min-w-0 rounded-xl bg-bg px-3 outline-none focus:ring-2 focus:ring-accent" />
            </label>
          </div>

          <h3 className="mt-5 font-semibold">Medidas</h3>
          <p className="mb-3 text-sm text-muted">Anota solo las que quieras seguir.</p>
          <Button variant="secondary" className="mb-4 w-full" onClick={() => setGuide('tips')}>Cómo medirme, paso a paso</Button>
          <div className="grid grid-cols-2 gap-3">
            {MEASURE_KEYS.map((k) => (
              <div key={k}>
                <label htmlFor={`m-${k}`} className="mb-1 block text-sm font-semibold text-muted">{MEASURES[k].label}</label>
                <div className="flex h-12 items-center rounded-xl bg-bg pl-3 focus-within:ring-2 focus-within:ring-accent">
                  <input
                    id={`m-${k}`}
                    value={texts[k] ?? ''}
                    onChange={(e) => setTexts((t) => ({ ...t, [k]: e.target.value }))}
                    inputMode="decimal"
                    placeholder={lastText(k) ?? '—'}
                    className={inputCls}
                  />
                  <span className="text-sm text-muted">cm</span>
                  <button onClick={() => setGuide(k)} className="grid h-12 w-11 shrink-0 place-items-center" aria-label={`Cómo medir: ${MEASURES[k].label}`}>
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-surface-2 text-sm font-bold text-accent">?</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
          <Button className="mt-4 w-full" onClick={save}>Guardar</Button>
          <p role="status" className={`text-sm ${msg ? 'mt-2' : ''} ${msg?.ok ? 'text-accent' : 'text-danger'}`}>{msg?.text}</p>
        </Card>

        <div ref={chartRef}>
          <Card className="px-3">
            <h2 className="px-1 font-semibold">
              {labelOf(metric)} {metric !== 'fat' && <span className="font-normal text-muted">({unitOf(metric)})</span>}
            </h2>
            {last && (
              <dl className="mb-3 mt-2 grid grid-cols-3 gap-2 px-1">
                {[
                  ['Actual', num(last.value)],
                  ['Desde el anterior', prev ? signed(last.value - prev.value) : '—'],
                  ['Desde el inicio', prev ? signed(last.value - points[0].value) : '—'],
                ].map(([t, v]) => (
                  <div key={t} className="flex flex-col justify-between">
                    <dt className="text-xs text-muted">{t}</dt>
                    <dd className="text-xl font-bold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            <TrendChart data={points.map((p) => ({ t: p.date, v: p.value }))} unit={unitOf(metric)} />
          </Card>
        </div>

        {withData.length > 1 && (
          <Card className="px-2">
            <h2 className="px-2 font-semibold">Resumen</h2>
            <p className="mb-2 px-2 text-sm text-muted">Último valor y cambio desde el inicio. Toca una fila para ver su gráfico.</p>
            <ul>
              {withData.map((m) => {
                const s = series[m];
                const l = s[s.length - 1];
                return (
                  <li key={m}>
                    <button
                      onClick={() => select(m)}
                      aria-pressed={metric === m}
                      className={`flex min-h-12 w-full items-center gap-2 rounded-xl px-2 text-left ${metric === m ? 'bg-surface-2' : ''}`}
                    >
                      <span className="flex-1">{labelOf(m)}</span>
                      <span className="font-semibold tabular-nums">{num(l.value)} {unitOf(m)}</span>
                      <span className="w-14 text-right text-sm text-muted tabular-nums">{s.length > 1 ? signed(l.value - s[0].value) : '—'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {points.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 font-semibold">Registros: {labelOf(metric)}</h2>
            <ul className="space-y-1">
              {[...points].reverse().map((p) => (
                <li key={p.id} className="flex min-h-14 items-center gap-3 rounded-xl bg-surface px-4 py-2">
                  <span className="flex-1 text-sm text-muted">{fmtDay(p.date)}</span>
                  <span className="font-semibold tabular-nums">{num(p.value)} {unitOf(metric)}</span>
                  {metric !== 'fat' && (
                    <button
                      onClick={() => {
                        if (!confirm('¿Eliminar este registro?')) return;
                        void (metric === 'weight' ? deleteBodyWeight(p.id) : deleteMeasure(p.id, metric));
                      }}
                      className="grid h-10 w-10 place-items-center text-muted"
                      aria-label={`Eliminar registro del ${fmtDay(p.date)}`}
                    >
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {metric === 'fat' && (
              <p className="mt-2 px-1 text-xs text-muted">
                Se calcula con tu altura, cintura y cuello (y cadera, en mujeres). Es una estimación y puede desviarse varios puntos: fíjate en la tendencia.
              </p>
            )}
          </section>
        )}
      </div>

      {guide && <MeasureGuide step={guide} sex={profile?.sex} onStep={setGuide} onClose={() => setGuide(undefined)} />}
    </>
  );
}
