/** Día del calendario local (YYYY-MM-DD). `toISOString()` daría el día UTC, erróneo de madrugada. */
export function localDay(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d + delta));
}

/** Número escrito por el usuario, con coma o punto decimal. Redondea a 1 decimal; null si no es válido. */
export function parseDecimal(raw: string): number | null {
  const value = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d*)?$/.test(value)) return null;
  return Math.round(Number(value) * 10) / 10;
}
