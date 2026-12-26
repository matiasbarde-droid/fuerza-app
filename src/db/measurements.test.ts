import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from './db';
import { addMeasurements, deleteMeasure } from './history';
import { exportData, readBackup, restoreBackup } from './backup';

const profile = { sex: 'm' as const, heightCm: 178, waistCm: 90, neckCm: 38 };
const settings = { key: 'app', unit: 'kg', defaultRestSec: 90, sound: true, vibration: true, profile };

describe('medidas en la base de datos', () => {
  beforeAll(async () => {
    // Base tal como la dejó la versión anterior (v2), con datos dentro.
    const old = new Dexie('fuerza');
    old.version(2).stores({
      customExercises: 'id, name, createdAt', routines: 'id, updatedAt', sessions: 'id, startedAt, routineId',
      setLogs: 'id, sessionId, exerciseId, [exerciseId+date], date', bodyweight: 'id, date', cardio: 'id, date',
      settings: 'key', activeSession: 'key',
    });
    await old.table('settings').put(settings);
    await old.table('bodyweight').put({ id: 'b1', date: 5, kg: 80 });
    old.close();
  });
  afterAll(() => db.close());

  it('al actualizar conserva los datos y pasa las medidas del perfil al historial', async () => {
    const all = await db.measurements.toArray();
    expect(all.map((m) => m.values)).toEqual([{ waist: 90, neck: 38 }]);
    expect((await db.settings.get('app'))?.profile).toEqual({ sex: 'm', heightCm: 178 });
    expect(await db.bodyweight.count()).toBe(1);
  });

  it('completa el registro del mismo día y permite borrar una sola medida', async () => {
    await db.measurements.clear();
    const day = new Date(2026, 0, 10, 12).getTime();
    await addMeasurements({ waist: 88 }, day);
    await addMeasurements({ waist: 87, arm: 36 }, day + 3_600_000);
    await addMeasurements({ waist: 86 }, day + 86_400_000);
    const [first, second] = await db.measurements.orderBy('date').toArray();
    expect(first.values).toEqual({ waist: 87, arm: 36 });
    await deleteMeasure(first.id, 'arm');
    await deleteMeasure(second.id, 'waist');
    expect((await db.measurements.toArray()).map((m) => m.values)).toEqual([{ waist: 87 }]);
  });

  it('las medidas van en el respaldo', async () => {
    const before = await db.measurements.toArray();
    const { blob } = await exportData();
    await db.measurements.clear();
    await restoreBackup((await readBackup(new File([blob], 'r.json'))).data);
    expect(await db.measurements.toArray()).toEqual(before);
  });

  it('acepta un respaldo antiguo, con las medidas en el perfil', async () => {
    const file = new File([JSON.stringify({ app: 'fuerza', version: 1, exportedAt: '', data: { settings: [settings] } })], 'v1.json');
    await restoreBackup((await readBackup(file)).data);
    expect((await db.measurements.toArray()).map((m) => m.values)).toEqual([{ waist: 90, neck: 38 }]);
    expect((await db.settings.get('app'))?.profile).toEqual({ sex: 'm', heightCm: 178 });
  });
});
