/** Sheet joining, sector placement, cone -> sheet mapping and leftovers. */
import { sectorBox } from './cone.js';
import type { ConeGeometry, Leftover, Point2, SectorLayout, SheetSeam } from './types.js';

const rad = (d: number): number => (d * Math.PI) / 180;

/** Sheet made by sewing `count` identical width x length tarps along their long or short edges. */
export function joinSheets(
  width: number,
  length: number,
  count: number,
  joinEdge: 'long' | 'short',
  seamAllowance: number,
): { long: number; short: number; seamsOn: 'long' | 'short' | null; seamOffsets: number[] } {
  const w = Math.min(width, length);
  const l = Math.max(width, length);
  if (count <= 1) return { long: l, short: w, seamsOn: null, seamOffsets: [] };
  const d = joinEdge === 'long' ? w : l;
  const other = joinEdge === 'long' ? l : w;
  const joined = count * d - 2 * seamAllowance * (count - 1);
  const seamOffsets: number[] = [];
  for (let k = 1; k < count; k++) seamOffsets.push(k * d - (2 * k - 1) * seamAllowance);
  return {
    long: Math.max(joined, other),
    short: Math.min(joined, other),
    seamsOn: joined >= other ? 'long' : 'short',
    seamOffsets,
  };
}

export function layoutSector(
  sheet: { long: number; short: number; seamsOn: 'long' | 'short' | null; seamOffsets: number[] },
  cutRadius: number,
  cutAngle: number,
  placement: { rotated: boolean; limitedBy: 'along' | 'across' },
): SectorLayout {
  const { rotated, limitedBy } = placement;
  const sheetAlong = rotated ? sheet.short : sheet.long;
  const sheetAcross = rotated ? sheet.long : sheet.short;
  const box = sectorBox(cutRadius, cutAngle);
  const half = cutAngle / 2;
  const apex: Point2 = {
    x: sheetAlong / 2,
    y: cutAngle <= 180 ? 0 : cutRadius * Math.abs(Math.cos(rad(half))),
  };
  const at = (dirDeg: number): Point2 => ({
    x: apex.x + cutRadius * Math.cos(rad(dirDeg)),
    y: apex.y + cutRadius * Math.sin(rad(dirDeg)),
  });
  const joinedIsBase = (sheet.seamsOn === 'long' && !rotated) || (sheet.seamsOn === 'short' && rotated);
  const seams: SheetSeam[] = sheet.seamsOn
    ? sheet.seamOffsets.map((offset) => ({ axis: joinedIsBase ? 'across' : 'along', offset }))
    : [];
  return {
    sheetAlong,
    sheetAcross,
    rotated,
    limitedBy,
    apex,
    edgeB: at(90 - half),
    edgeA: at(90 + half),
    box,
    seams,
  };
}

/** Sheet point for a bearing round the tent (0 = door seam, counter-clockwise from above) and slant distance from the apex. */
export function coneToSheet(
  layout: SectorLayout,
  cone: ConeGeometry,
  bearing: number,
  slantFromApex: number,
): Point2 {
  const b = ((bearing % 360) + 360) % 360;
  const dir = rad(90 - cone.cutAngle / 2 + (b / 360) * cone.effectiveAngle);
  return {
    x: layout.apex.x + slantFromApex * Math.cos(dir),
    y: layout.apex.y + slantFromApex * Math.sin(dir),
  };
}

export function leftovers(layout: SectorLayout, cone: ConeGeometry): Leftover[] {
  const { box, sheetAlong, sheetAcross } = layout;
  const R = cone.cutRadius;
  const theta = cone.cutAngle;
  const out: Leftover[] = [];
  const add = (l: Leftover): void => {
    if (l.width >= 25 && l.length >= 25) out.push(l);
  };

  const farDepth = sheetAcross - box.depth;
  add({
    id: 'far-strip',
    label: 'Far strip',
    count: 1,
    width: sheetAlong,
    length: farDepth,
    area: sheetAlong * farDepth,
    use: 'Door flap, sod skirt or storm flap strips',
  });
  const sideWidth = (sheetAlong - box.width) / 2;
  add({
    id: 'side-strips',
    label: 'Side strips',
    count: 2,
    width: sideWidth,
    length: box.depth,
    area: sideWidth * box.depth,
    use: 'Stake loops, reinforcing patches, stuff sack',
  });
  let mouthArea = 0;
  if (theta > 180) {
    const width = 2 * R * Math.sin(rad(theta / 2));
    const length = R * Math.abs(Math.cos(rad(theta / 2)));
    mouthArea = (width * length) / 2;
    add({
      id: 'mouth-wedge',
      label: 'Mouth wedge',
      count: 1,
      width,
      length,
      area: mouthArea,
      use: 'Door flap: it is already the shape of the opening',
    });
  }
  const sectorArea = (rad(theta) / 2) * R * R;
  add({
    id: 'corners',
    label: 'Corners',
    count: 2,
    width: box.width / 2,
    length: box.depth,
    area: (box.width * box.depth - sectorArea - mouthArea) / 2,
    use: 'Smoke flaps, pole-cap and stake-loop patches',
  });
  return out;
}
