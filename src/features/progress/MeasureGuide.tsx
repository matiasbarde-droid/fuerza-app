/**
 * Guía ilustrada "cómo medirse": una lámina por medida, con el dibujo de dónde
 * va la cinta, los pasos y el error más común. Se abre encima del formulario
 * para no perder lo que ya se escribió.
 */
import { useEffect, useId, useRef } from 'react';
import { FRONT, renderShape, SILHOUETTE } from '../../components/BodyMap';
import { Button } from '../../components/ui';
import { GENERAL_TIPS, MEASURE_KEYS, measureInfo, type MeasureKey } from '../../domain/measures';

export type GuideStep = 'tips' | MeasureKey;
const STEPS: GuideStep[] = ['tips', ...MEASURE_KEYS];

/** Centro y radio de la cinta sobre la figura (lienzo de 120 × 236). */
const TAPE: Record<MeasureKey, { cx: number; cy: number; rx: number; ry: number }> = {
  neck: { cx: 60, cy: 31, rx: 6.5, ry: 2 },
  shoulders: { cx: 60, cy: 45, rx: 34, ry: 4 },
  chest: { cx: 60, cy: 54, rx: 21.5, ry: 3.5 },
  arm: { cx: 32, cy: 61, rx: 7.5, ry: 2.4 },
  forearm: { cx: 26.5, cy: 87, rx: 7, ry: 2.2 },
  waist: { cx: 60, cy: 86, rx: 19.5, ry: 3.2 },
  hip: { cx: 60, cy: 118, rx: 21.5, ry: 3.5 },
  thigh: { cx: 49.5, cy: 143, rx: 11, ry: 2.8 },
  calf: { cx: 50, cy: 193, rx: 8.5, ry: 2.4 },
};

function Body({ at, sex, label, zoom }: { at: MeasureKey; sex?: 'm' | 'f'; label: string; zoom?: boolean }) {
  const id = `guia-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  // En mujeres la cintura se mide en la parte más estrecha, por encima del ombligo.
  const t = at === 'waist' && sex === 'f' ? { ...TAPE.waist, cy: 78 } : TAPE[at];
  const half = Math.max(24, t.rx + 8);
  const viewBox = zoom ? `${t.cx - half} ${t.cy - half} ${half * 2} ${half * 2}` : '0 0 120 236';
  const tape = { fill: 'none', stroke: 'var(--color-accent)', strokeWidth: zoom ? 2 : 3 };
  return (
    <svg viewBox={viewBox} className={zoom ? 'h-40 w-40 rounded-xl bg-bg' : 'h-52 w-auto'} role="img" aria-label={label}>
      <g id={id}>
        {SILHOUETTE.map((s, i) => renderShape(s, { fill: 'var(--color-line)' }, `b${i}`))}
        {FRONT.map(([, s], i) =>
          renderShape(s, { fill: 'var(--color-muted)', fillOpacity: 0.25, stroke: 'var(--color-surface)', strokeWidth: 0.6 }, `m${i}`),
        )}
      </g>
      <use href={`#${id}`} transform="matrix(-1 0 0 1 120 0)" />
      <circle cx={60} cy={16} r={11} fill="var(--color-line)" />
      <rect x={55} y={26} width={10} height={9} rx={3} fill="var(--color-line)" />
      {/* Ombligo: la referencia de la cintura */}
      <circle cx={60} cy={86} r={1} fill="var(--color-bg)" />
      {/* Cinta: por detrás (discontinua) y por delante (continua) */}
      <path d={`M${t.cx - t.rx},${t.cy} A${t.rx},${t.ry} 0 0 1 ${t.cx + t.rx},${t.cy}`} {...tape} strokeOpacity={0.45} strokeDasharray="2 1.5" />
      <path d={`M${t.cx - t.rx},${t.cy} A${t.rx},${t.ry} 0 0 0 ${t.cx + t.rx},${t.cy}`} {...tape} strokeLinecap="round" />
    </svg>
  );
}

export default function MeasureGuide({
  step, sex, onStep, onClose,
}: {
  step: GuideStep;
  sex?: 'm' | 'f';
  onStep: (s: GuideStep) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  // Con llaves: en Chrome reciente scrollTo devuelve una promesa y React la tomaría por la limpieza.
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [step]);

  const i = STEPS.indexOf(step);
  const info = step === 'tips' ? null : measureInfo(step, sex);
  const title = info ? info.label : 'Antes de medirte';

  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-label={`Cómo medirse: ${title}`}
      className="m-0 mx-auto mt-auto w-full max-w-xl rounded-t-2xl bg-surface p-0 text-text backdrop:bg-black/70"
    >
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-center gap-2 px-4 pt-3">
          <h2 className="flex-1 text-xl font-bold">{title}</h2>
          <span className="text-sm text-muted tabular-nums">{i + 1} de {STEPS.length}</span>
          <button onClick={onClose} className="-mr-2 grid h-12 w-12 place-items-center text-2xl text-muted" aria-label="Cerrar guía">×</button>
        </div>

        <div ref={scroller} className="overflow-y-auto px-4 pb-4">
          {step === 'tips' || !info ? (
            <ul className="list-disc space-y-3 pl-5">
              {GENERAL_TIPS.map((t) => <li key={t}>{t}</li>)}
            </ul>
          ) : (
            <>
              <p className="text-muted">{info.where}</p>
              <div className="my-3 flex items-center justify-center gap-4">
                <Body at={step} sex={sex} label={`Figura de frente con la cinta en: ${info.label}`} />
                <Body at={step} sex={sex} zoom label={`Detalle de la zona: ${info.label}`} />
              </div>
              <ol className="list-decimal space-y-2 pl-5">
                {info.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
              <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm">
                <b>Error común:</b> {info.mistake}
              </p>
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-line p-4">
          <Button variant="secondary" disabled={i === 0} onClick={() => onStep(STEPS[i - 1])}>Anterior</Button>
          {i < STEPS.length - 1 ? (
            <Button onClick={() => onStep(STEPS[i + 1])}>Siguiente</Button>
          ) : (
            <Button onClick={onClose}>Listo</Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
