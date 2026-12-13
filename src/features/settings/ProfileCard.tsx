/**
 * Perfil opcional (sexo, edad, altura, peso, medidas) para estimar calorías
 * y % de grasa. Todo se queda en el teléfono.
 */
import { useEffect, useState } from 'react';
import { Card, Chip } from '../../components/ui';
import { parseDecimal } from '../../components/fields';
import { updateSettings, useSettings } from '../../db/settings';
import { addBodyWeight, useBodyWeights } from '../../db/history';
import { ageFrom, navyBodyFat, restingKcalPerDay, type Profile } from '../../domain/calories';
import { displayToKg, formatWeight, kgToDisplay } from '../../domain/units';

/** Campo numérico que guarda al salir (o con Enter). */
function NumField({
  label, value, unit, onSave, placeholder, hint,
}: {
  label: string;
  value: number | undefined;
  unit: string;
  onSave: (v: number | undefined) => void;
  placeholder?: string;
  hint?: string;
}) {
  const shown = value == null ? '' : String(value).replace('.', ',');
  const [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-muted">{label}</span>
      <span className="flex h-12 items-center gap-2 rounded-xl bg-bg px-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => text !== shown && onSave(parseDecimal(text) ?? undefined)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          inputMode="decimal"
          placeholder={placeholder}
          className="w-full min-w-0 bg-transparent font-bold outline-none"
        />
        <span className="text-sm text-muted">{unit}</span>
      </span>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export default function ProfileCard() {
  const settings = useSettings();
  const weights = useBodyWeights();
  const p: Profile = settings.profile ?? {};
  const lastKg = weights?.at(-1)?.kg;
  const unit = settings.unit;

  const save = (patch: Partial<Profile>) => updateSettings({ profile: { ...p, ...patch } });
  const inRange = (v: number | undefined, min: number, max: number) => (v != null && v >= min && v <= max ? v : undefined);

  const bf = navyBodyFat(p);
  const rmr = restingKcalPerDay(p, lastKg);
  const age = ageFrom(p.birthYear);
  const thisYear = new Date().getFullYear();

  return (
    <Card>
      <h2 className="mb-1 font-semibold">Perfil</h2>
      <p className="mb-3 text-sm text-muted">
        Opcional. Se usa para estimar las calorías de cada entrenamiento y tu % de grasa. No sale del teléfono.
      </p>

      <span className="mb-1 block text-xs font-semibold text-muted">Sexo (para las fórmulas)</span>
      <div className="mb-3 flex gap-2">
        <Chip active={p.sex === 'm'} onClick={() => save({ sex: p.sex === 'm' ? undefined : 'm' })}>Hombre</Chip>
        <Chip active={p.sex === 'f'} onClick={() => save({ sex: p.sex === 'f' ? undefined : 'f' })}>Mujer</Chip>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <NumField
          label="Año de nacimiento"
          value={p.birthYear}
          unit={age ? `${age} años` : ''}
          placeholder="1990"
          onSave={(v) => save({ birthYear: inRange(v, 1900, thisYear - 10) })}
        />
        <NumField label="Altura" value={p.heightCm} unit="cm" placeholder="175" onSave={(v) => save({ heightCm: inRange(v, 100, 250) })} />
        <NumField
          label="Peso actual"
          value={lastKg != null ? kgToDisplay(lastKg, unit) : undefined}
          unit={unit}
          placeholder="80"
          hint="Se guarda en Progreso → Peso"
          onSave={(v) => {
            if (v && v > 20 && v < 700) void addBodyWeight(displayToKg(v, unit), Date.now());
          }}
        />
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold">Medidas (opcional, para el % de grasa)</summary>
        <p className="mt-2 text-xs text-muted">
          Con cinta métrica, sin apretar. Cintura: a la altura del ombligo. Cuello: justo bajo la nuez. Cadera (solo
          mujeres): en la parte más ancha.
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <NumField label="Cintura" value={p.waistCm} unit="cm" onSave={(v) => save({ waistCm: inRange(v, 40, 200) })} />
          <NumField label="Cuello" value={p.neckCm} unit="cm" onSave={(v) => save({ neckCm: inRange(v, 20, 70) })} />
          <NumField label="Cadera" value={p.hipCm} unit="cm" onSave={(v) => save({ hipCm: inRange(v, 50, 200) })} />
        </div>
      </details>

      {(bf != null || rmr != null) && (
        <div className="mt-4 grid grid-cols-2 gap-2 text-center">
          {bf != null && (
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-xs text-muted">% grasa estimado</p>
              <p className="text-xl font-bold tabular-nums">{bf.toLocaleString('es-ES')} %</p>
            </div>
          )}
          {rmr != null && (
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-xs text-muted">Metabolismo en reposo</p>
              <p className="text-xl font-bold tabular-nums">{Math.round(rmr).toLocaleString('es-ES')} kcal</p>
            </div>
          )}
        </div>
      )}
      {lastKg != null && !rmr && (
        <p className="mt-3 text-xs text-muted">
          Con tu peso ({formatWeight(lastKg, unit)}) ya se estiman calorías; añade sexo, año y altura para afinar.
        </p>
      )}
      {(bf != null || rmr != null) && (
        <p className="mt-2 text-xs text-muted">Estimaciones (Mifflin-St Jeor y método de la Marina de EE. UU.); pueden desviarse varios puntos.</p>
      )}
    </Card>
  );
}
