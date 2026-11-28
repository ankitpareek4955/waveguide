export function formatGhz(value: number | null, decimals = 3): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toFixed(decimals);
}

export function formatRadPerM(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toFixed(2);
}

/** Formats velocity in units of 10^8 m/s for clean tabular display */
export function formatVelocity1e8(valueMPerS: number | null): string {
  if (valueMPerS === null || !Number.isFinite(valueMPerS)) return '—';
  return (valueMPerS / 1e8).toFixed(4);
}

export function formatOhms(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toFixed(2);
}

export function formatMm(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toFixed(2);
}
