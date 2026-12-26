/**
 * Mapa corporal (frente y espalda) con los músculos trabajados iluminados.
 * Dibujo propio y esquemático: se dibuja la mitad izquierda de cada figura y
 * se refleja para la derecha. La intensidad del color depende de las series
 * que recibió cada músculo (principal = 1 serie, secundario = 0,5).
 */
import { useId } from 'react';
import { MUSCLES_ES } from '../data/translations.es';

type Shape =
  | { el: 'path'; d: string }
  | { el: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { el: 'rect'; x: number; y: number; w: number; h: number; r: number };

const P = (d: string): Shape => ({ el: 'path', d });
const E = (cx: number, cy: number, rx: number, ry: number): Shape => ({ el: 'ellipse', cx, cy, rx, ry });
const R = (x: number, y: number, w: number, h: number, r: number): Shape => ({ el: 'rect', x, y, w, h, r });

/** Silueta base (mitad izquierda), común a frente y espalda. */
export const SILHOUETTE: Shape[] = [
  P('M60,34 L48,35 Q40,37 38,46 L40,70 Q41,92 44,108 L60,112 Z'), // tronco
  R(26, 40, 12, 38, 6), // brazo
  R(21, 76, 11, 36, 5), // antebrazo
  E(25, 116, 4.5, 6), // mano
  P('M60,104 L43,104 Q39,112 40,122 L60,124 Z'), // cadera
  R(40, 112, 19, 64, 9), // muslo
  R(43, 174, 14, 50, 7), // pierna
  E(49, 228, 7, 4), // pie
];

/** Músculos (mitad izquierda) por vista. Las claves son las de free-exercise-db. */
export const FRONT: [muscle: string, shape: Shape][] = [
  ['traps', P('M55,30 L46,36 L56,37 Z')],
  ['shoulders', E(37, 45, 8, 8)],
  ['chest', P('M59,39 L47,39 Q41,41 41,49 Q42,58 50,61 L59,60 Z')],
  ['abdominals', P('M59,64 L50,64 Q47,64 47,67 L47,98 Q50,104 59,106 Z')],
  ['biceps', E(32, 60, 5, 11)],
  ['forearms', E(26.5, 92, 4.5, 13)],
  ['abductors', E(42.5, 117, 3, 8)],
  ['quadriceps', E(49.5, 146, 7.5, 26)],
  ['adductors', P('M57,118 L59.5,120 L59.5,152 Q56,142 55,124 Z')],
  ['calves', E(46.5, 196, 3.5, 14)],
];

const BACK: [muscle: string, shape: Shape][] = [
  ['traps', P('M60,29 L55,30 L44,40 L52,46 L60,58 Z')],
  ['shoulders', E(37, 45, 8, 8)],
  ['middle back', P('M60,58 L52,46 L47,50 L49,64 L60,72 Z')],
  ['lats', P('M47,50 Q40,52 41,66 Q44,86 52,96 L58,92 L60,72 L49,64 Z')],
  ['lower back', P('M60,92 L54,94 Q52,102 53,108 L60,110 Z')],
  ['triceps', E(32, 61, 5, 11)],
  ['forearms', E(26.5, 92, 4.5, 13)],
  ['abductors', E(44, 110, 4.5, 5)],
  ['glutes', E(51, 121, 9, 10)],
  ['hamstrings', E(50, 153, 7.5, 22)],
  ['adductors', P('M57.5,134 L59.5,136 L59.5,160 Q57,152 56.5,140 Z')],
  ['calves', E(50, 195, 6.5, 15)],
];

export function renderShape(s: Shape, props: Record<string, string | number>, key?: string | number) {
  if (s.el === 'path') return <path key={key} d={s.d} {...props} />;
  if (s.el === 'ellipse') return <ellipse key={key} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...props} />;
  return <rect key={key} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} {...props} />;
}

const BASE = 'var(--color-surface-2)';
const IDLE = 'var(--color-line)';
const ACCENT = 'var(--color-accent)';

function Figure({ view, level, label }: { view: 'front' | 'back'; level: (m: string) => number; label: string }) {
  const id = `half-${view}-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const muscles = view === 'front' ? FRONT : BACK;
  const fill = (m: string) => {
    const l = level(m);
    return l > 0 ? { fill: ACCENT, fillOpacity: 0.3 + 0.7 * l } : { fill: IDLE, fillOpacity: 1 };
  };
  return (
    <figure className="flex-1 text-center">
      <svg viewBox="0 0 120 236" className="mx-auto h-64 w-auto" role="img" aria-label={label}>
        <g id={id}>
          {SILHOUETTE.map((s, i) => renderShape(s, { fill: BASE }, `b${i}`))}
          {muscles.map(([m, s], i) =>
            renderShape(s, { ...fill(m), stroke: 'var(--color-bg)', strokeWidth: 0.8 }, `m${i}`),
          )}
          {/* Segmentos del abdomen (solo decorativo) */}
          {view === 'front' && <path d="M47,76 L59,76 M47.5,88 L59,88" stroke="var(--color-bg)" strokeWidth={0.9} />}
        </g>
        {/* Mitad derecha: reflejo de la izquierda */}
        <use href={`#${id}`} transform="matrix(-1 0 0 1 120 0)" />
        {/* Cabeza y cuello (centrados) */}
        <circle cx={60} cy={16} r={11} fill={BASE} />
        <rect x={55} y={26} width={10} height={9} rx={3} {...fill('neck')} stroke="var(--color-bg)" strokeWidth={0.8} />
      </svg>
      <figcaption className="text-xs text-muted">{label}</figcaption>
    </figure>
  );
}

/**
 * @param sets  series por músculo (clave de free-exercise-db → nº de series)
 * @param full  nº de series con el que un músculo se ve al 100 %
 */
export default function BodyMap({
  sets,
  full = 6,
  showList = true,
}: {
  sets: Record<string, number>;
  full?: number;
  /** Lista de músculos con su nº de series bajo el dibujo. */
  showList?: boolean;
}) {
  const level = (m: string) => Math.min(1, (sets[m] ?? 0) / full);
  const trained = Object.entries(sets)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div>
      <div className="flex gap-2">
        <Figure view="front" level={level} label="Frente" />
        <Figure view="back" level={level} label="Espalda" />
      </div>
      {/* Leyenda de intensidad */}
      <div className="mt-2 flex items-center justify-center gap-2 text-xs text-muted" aria-hidden="true">
        <span>Menos series</span>
        {[0.3, 0.55, 0.8, 1].map((o) => (
          <span key={o} className="h-3 w-5 rounded-sm" style={{ background: ACCENT, opacity: o }} />
        ))}
        <span>Más</span>
      </div>
      {/* Mismos datos en texto (accesible y exacto) */}
      {showList && trained.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5 text-xs">
          {trained.map(([m, n]) => (
            <li key={m} className="rounded-full bg-surface-2 px-2.5 py-1">
              {MUSCLES_ES[m] ?? m} · <b className="tabular-nums">{n.toLocaleString('es-ES', { maximumFractionDigits: 1 })}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Series por músculo de una lista de series (principal = 1, secundario = 0,5). */
export function muscleSetsFrom(
  logs: { exerciseId: string }[],
  musclesOf: (id: string) => { primary: string[]; secondary: string[] } | undefined,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of logs) {
    const m = musclesOf(l.exerciseId);
    for (const mu of m?.primary ?? []) out[mu] = (out[mu] ?? 0) + 1;
    for (const mu of m?.secondary ?? []) out[mu] = (out[mu] ?? 0) + 0.5;
  }
  return out;
}
