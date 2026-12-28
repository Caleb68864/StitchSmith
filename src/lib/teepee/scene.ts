/** Door, stove jack and object fit inside the cone. */
import { coneToSheet } from './layout.js';
import type {
  ConeGeometry,
  DoorResult,
  JackResult,
  ObjectFit,
  Point2,
  SceneFit,
  SceneObjectId,
  SectorLayout,
  TeepeeInputs,
} from './types.js';

const rad = (d: number): number => (d * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;

/** Plan coordinates: x towards the door, y to its left seen from above. */
export function polar(offset: number, bearing: number): Point2 {
  return { x: offset * Math.cos(rad(bearing)), y: offset * Math.sin(rad(bearing)) };
}

export function doorFor(cone: ConeGeometry, doorHeight: number, doorWidth: number): DoorResult {
  // Never taller than the fabric: an apex cut can bring the top edge below 90 % of the height.
  const height = Math.min(doorHeight, 0.9 * cone.height, cone.topHeight);
  const slantHeight = height / Math.sin(rad(cone.wallAngle));
  return {
    height,
    slantHeight,
    topFromApex: cone.slant - slantHeight,
    wedgeAngle: deg(doorWidth / cone.baseRadius),
    topWidth: doorWidth * (1 - slantHeight / cone.slant),
  };
}

export function objectFit(
  cone: ConeGeometry,
  id: SceneObjectId,
  offset: number,
  bearing: number,
  radial: number,
  tangential: number,
  top: number,
  requiredClearance: number,
): ObjectFit {
  const reach = cone.baseRadius * (1 - top / cone.height);
  const k = Math.sin(rad(cone.wallAngle));
  let clearance = Infinity;
  for (const dr of [-radial / 2, radial / 2]) {
    for (const dt of [-tangential / 2, tangential / 2]) {
      const rho = Math.hypot(offset + dr, dt);
      clearance = Math.min(clearance, (reach - rho) * k);
    }
  }
  return {
    id,
    center: polar(offset, bearing),
    radial,
    tangential,
    top,
    clearance,
    fits: clearance >= requiredClearance,
  };
}

export function sceneFit(cone: ConeGeometry, i: TeepeeInputs): SceneFit {
  return {
    objects: [
      objectFit(
        cone, 'stove', i.stove_offset, i.stove_bearing,
        i.stove_length, i.stove_width, i.stove_leg + i.stove_height, i.stove_clearance,
      ),
      objectFit(cone, 'person', i.person_offset, i.person_bearing, 280, 460, i.person_height, 0),
      objectFit(
        cone, 'cot', i.cot_offset, i.cot_bearing,
        i.cot_width, i.cot_length, i.cot_height, 0,
      ),
    ],
    standingRadius: Math.max(0, cone.baseRadius * (1 - (i.person_height + 50) / cone.height)),
  };
}

export function jackFor(
  cone: ConeGeometry,
  layout: SectorLayout,
  i: TeepeeInputs,
): JackResult | null {
  if (!(i.pipe_diameter > 0)) return null;
  const pipeOffset = Math.max(0, i.stove_offset + i.stove_length / 2 - i.pipe_diameter);
  if (pipeOffset >= cone.baseRadius) return null;
  // Also through the apex when the pipe falls inside the cut-away apex disc: no fabric is left there to hold a jack.
  const holeMinor = i.pipe_diameter + 50.8;
  // The whole hole (pipe plus 1 in clearance) must sit inside the opening, not just the pipe's centre.
  const throughApex = pipeOffset < i.pipe_diameter || pipeOffset + holeMinor / 2 <= cone.apexOpeningRadius;
  const holeMajor = holeMinor / Math.cos(rad(cone.wallAngle));
  const patchSize = Math.max(457.2, holeMajor + 150);
  const base = { throughApex, pipeOffset, bearing: i.stove_bearing, holeMinor, holeMajor, patchSize };
  if (throughApex) {
    return { ...base, height: cone.height, slantFromApex: 0, sheetPoint: null };
  }
  const slantFromApex = (cone.slant * pipeOffset) / cone.baseRadius;
  return {
    ...base,
    height: cone.height * (1 - pipeOffset / cone.baseRadius),
    slantFromApex,
    sheetPoint: coneToSheet(layout, cone, i.stove_bearing, slantFromApex),
  };
}
