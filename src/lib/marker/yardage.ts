export const MM_PER_YARD = 914.4;

export const WIDTH_PRESETS: readonly { id: '54' | '58' | '60'; label: string; widthMm: number }[] = [
  { id: '54', label: '54"', widthMm: 1371.6 },
  { id: '58', label: '58"', widthMm: 1473.2 },
  { id: '60', label: '60"', widthMm: 1524 },
];

export function mmToMetres(mm: number): number { return mm / 1000; }
export function mmToYards(mm: number): number { return mm / MM_PER_YARD; }

export function buyYards(lengthMm: number): number {
  if (lengthMm <= 0) return 0;
  return Math.ceil(mmToYards(lengthMm) * 8 - 1e-9) / 8;
}
