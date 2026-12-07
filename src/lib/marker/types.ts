export interface NestItem { key: string; wMm: number; hMm: number; rotationsDeg: number[] }

export interface NestPlacement { key: string; xMm: number; yMm: number; wMm: number; hMm: number; rotationDeg: number }

export interface NestResult {
  widthMm: number;
  gapMm: number;
  placements: NestPlacement[];
  unplaced: { key: string; reason: string }[];
  lengthMm: number;
  /** Bounding-box utilisation; the heuristic does not account for true outlines. */
  utilisation: number;
}
