/**
 * Pantalla para reemplazar un ejercicio: arriba, sugerencias que trabajan los
 * mismos músculos (priorizando tu equipamiento); debajo, toda la biblioteca.
 */
import { useMemo, type ReactNode } from 'react';
import { ExerciseImage } from '../../components/ExerciseImage';
import { EQUIPMENT_ES, MUSCLES_ES } from '../../data/translations.es';
import { similarExercises } from '../../domain/similar';
import ExerciseListPage from './ExerciseListPage';
import { useExercises, type Exercise } from './library';

const musclesText = (e: Exercise) => e.primaryMuscles.map((m) => MUSCLES_ES[m] ?? m).join(', ');

export default function ReplacePicker({
  targetExerciseId,
  preferEquipment,
  onPick,
  extra,
}: {
  targetExerciseId: string;
  /** Equipamiento que ya usas (p. ej. el de tu rutina): se prioriza. */
  preferEquipment?: string[];
  onPick: (e: Exercise) => void;
  /** Opciones extra (p. ej. "cambiar también en la rutina"). */
  extra?: ReactNode;
}) {
  const all = useExercises();
  const target = all?.find((e) => e.id === targetExerciseId);
  const suggestions = useMemo(
    () => (target && all ? similarExercises(target, all, { preferEquipment, limit: 8 }) : []),
    [target, all, preferEquipment],
  );

  const intro = (
    <div className="space-y-3 px-4 pb-4">
      {target && (
        <div className="flex items-center gap-3 rounded-2xl bg-surface p-2">
          <ExerciseImage thumb exercise={target} className="h-12 w-12 shrink-0 rounded-lg" />
          <div className="min-w-0">
            <p className="text-xs text-muted">Reemplazando</p>
            <p className="truncate font-semibold">{target.name}</p>
            <p className="truncate text-xs text-muted">{musclesText(target)}</p>
          </div>
        </div>
      )}
      {extra}
      {suggestions.length > 0 && (
        <>
          <h2 className="pt-1 text-sm font-semibold">Sugeridos · trabajan los mismos músculos</h2>
          <ul className="space-y-2">
            {suggestions.map((e) => (
              <li key={e.id}>
                <button
                  onClick={() => onPick(e)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-accent/30 bg-surface p-2 text-left active:bg-surface-2"
                >
                  <ExerciseImage thumb exercise={e} className="h-14 w-14 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{e.name}</p>
                    <p className="truncate text-sm text-muted">
                      {[musclesText(e), e.equipment && EQUIPMENT_ES[e.equipment]].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-accent">Usar</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 className="pt-2 text-sm font-semibold">O busca cualquier otro</h2>
    </div>
  );

  return <ExerciseListPage onPick={onPick} title="Reemplazar ejercicio" intro={intro} />;
}
