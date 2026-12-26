import { describe, expect, it } from 'vitest';
import { bodyFatSeries, currentBodyFat, latestValues, measureSeries, splitLegacyProfile, type Measurement } from './measures';

const all: Measurement[] = [
  { id: 'b', date: 200, values: { waist: 88 } },
  { id: 'a', date: 100, values: { waist: 90, neck: 38 } },
  { id: 'c', date: 300, values: { arm: 36 } },
];
const profile = { sex: 'm' as const, heightCm: 178 };

describe('medidas corporales', () => {
  it('ordena el historial de una medida por fecha', () => {
    expect(measureSeries(all, 'waist').map((p) => p.value)).toEqual([90, 88]);
  });
  it('reúne el último valor conocido de cada medida', () => {
    expect(latestValues(all)).toEqual({ waist: 88, neck: 38, arm: 36 });
  });
  it('calcula el % de grasa arrastrando la última medida de cuello', () => {
    const s = bodyFatSeries(profile, all);
    expect(s.map((p) => p.id)).toEqual(['a', 'b']); // el día del brazo no cuenta
    expect(s[1].value).toBeLessThan(s[0].value);
    expect(currentBodyFat(profile, all)).toBe(s[1].value);
  });
  it('separa las medidas antiguas del perfil', () => {
    expect(splitLegacyProfile({ ...profile, waistCm: 90 })).toEqual({ profile, values: { waist: 90 } });
  });
});
