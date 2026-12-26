/** Utilidades para los campos de fecha de los registros. */

/** yyyy-mm-dd de hoy en hora local (para <input type="date">). */
export function todayISO(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

/**
 * yyyy-mm-dd → ms. Hoy usa la hora actual (para que el último registro sea
 * el más reciente); otros días, el mediodía local (evita saltos por zona horaria).
 */
export function isoToMs(iso: string): number {
  if (iso === todayISO()) return Date.now();
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}

export const fmtDay = (t: number) =>
  new Date(t).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
