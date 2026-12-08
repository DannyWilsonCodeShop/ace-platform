/** Clamp a slider value to [0, 100]. NaN and non-numbers give 50. */
export function clipPercent(value: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 50;
  if (value <= 0) return 0;
  if (value >= 100) return 100;
  return value;
}

/** CSS clip-path that shows the left `percent` of the top image. */
export function clipPathFor(percent: number): string {
  const p = clipPercent(percent);
  return `inset(0 ${100 - p}% 0 0)`;
}
