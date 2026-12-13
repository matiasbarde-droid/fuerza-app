/** Rutas de reemplazo: en la sesión en curso y en el editor de rutinas. */
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { replaceSessionExercise, useActiveSession } from '../../db/session';
import { updateRoutine, useRoutine } from '../../db/routines';
import { useExerciseMap, type Exercise } from '../exercises/library';
import ReplacePicker from '../exercises/ReplacePicker';
import { PageHeader } from '../../components/ui';

/** Equipamiento usado en una lista de ejercicios (para priorizarlo en las sugerencias). */
function useEquipmentOf(ids: string[]): string[] {
  const map = useExerciseMap();
  return useMemo(
    () => [...new Set(ids.map((id) => map?.get(id)?.equipment).filter((x): x is string => !!x))],
    [map, ids.join('|')],
  );
}

/** /entrenar/reemplazar/:exId — reemplazo durante el entrenamiento. */
export function SessionReplacePage() {
  const { exId } = useParams();
  const session = useActiveSession();
  const navigate = useNavigate();
  const [alsoRoutine, setAlsoRoutine] = useState(false);
  const ex = session?.exercises.find((e) => e.id === exId);
  const equipment = useEquipmentOf(session?.exercises.map((e) => e.exerciseId) ?? []);

  if (session === undefined) return <PageHeader title="Cargando…" back />;
  if (!ex) return <PageHeader title="Ejercicio no encontrado" back />;

  async function pick(e: Exercise) {
    await replaceSessionExercise(ex!.id, e.id, { equipment: e.equipment, category: e.category }, alsoRoutine);
    navigate('/entrenar', { replace: true });
  }

  const done = ex.sets.filter((s) => s.done).length;
  return (
    <ReplacePicker
      targetExerciseId={ex.exerciseId}
      preferEquipment={equipment}
      onPick={pick}
      extra={
        <>
          {done > 0 && (
            <p className="text-xs text-muted">
              Ya hiciste {done} {done === 1 ? 'serie' : 'series'}: se guardan con el ejercicio original y el nuevo hará las
              que faltan.
            </p>
          )}
          {ex.routineItemId && (
            <label className="flex items-center gap-3 rounded-xl bg-surface px-3 py-3 text-sm">
              <input
                type="checkbox"
                checked={alsoRoutine}
                onChange={(e) => setAlsoRoutine(e.target.checked)}
                className="h-5 w-5 accent-[var(--color-accent)]"
              />
              Cambiarlo también en la rutina (para las próximas veces)
            </label>
          )}
        </>
      }
    />
  );
}

/** /rutinas/:id/dia/:dayId/reemplazar/:itemId — reemplazo en el editor de rutinas. */
export function RoutineReplacePage() {
  const { id, dayId, itemId } = useParams();
  const routine = useRoutine(id);
  const navigate = useNavigate();
  const item = routine?.days.find((d) => d.id === dayId)?.items.find((i) => i.id === itemId);
  const equipment = useEquipmentOf(routine?.days.flatMap((d) => d.items.map((i) => i.exerciseId)) ?? []);

  if (routine === undefined) return <PageHeader title="Cargando…" back />;
  if (!routine || !item) return <PageHeader title="Ejercicio no encontrado" back />;

  async function pick(e: Exercise) {
    await updateRoutine(routine!.id, (r) => {
      const it = r.days.find((d) => d.id === dayId)?.items.find((i) => i.id === itemId);
      if (it) {
        it.exerciseId = e.id;
        it.weightKg = null; // otro ejercicio: el peso anterior no sirve
      }
    });
    navigate(-1);
  }

  return <ReplacePicker targetExerciseId={item.exerciseId} preferEquipment={equipment} onPick={pick} />;
}
