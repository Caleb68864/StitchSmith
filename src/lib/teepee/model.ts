/** Defaults, validation and the top-level calculation. */
import {
  MAX_SECTOR_ANGLE,
  MIN_SECTOR_ANGLE,
  coneFromSector,
  maxCutRadius,
  sectorBox,
  sectorForDiameterAngle,
  sectorForDiameterHeight,
  type ConeAllowances,
} from './cone.js';
import { formatAngle, formatLength } from './format.js';
import { joinSheets, layoutSector, leftovers } from './layout.js';
import { planReverse } from './plans.js';
import { doorFor, jackFor, sceneFit } from './scene.js';
import {
  type ConeGeometry,
  type SectorLayout,
  type TarpOption,
  type TeepeeInputs,
  type TeepeeModel,
  type TeepeeResult,
  type TeepeeWarning,
} from './types.js';

export const DEFAULT_TEEPEE_INPUTS: TeepeeInputs = {
  mode: 'forward',
  units: 'ft',
  tarp_width: 4876.8,
  tarp_length: 6096,
  tarp_count: 1,
  join_edge: 'long',
  sector_angle: 240,
  cut_radius: 0,
  target_diameter: 3657.6,
  reverse_by: 'height',
  target_height: 2438.4,
  target_angle: 240,
  fabric_width: 1524,
  hem: 0,
  overlap: 152.4,
  apex_cut: 0,
  seam_allowance: 12.7,
  door_height: 1219.2,
  door_width: 762,
  stove_length: 406.4,
  stove_width: 228.6,
  stove_height: 254,
  stove_leg: 152.4,
  pipe_diameter: 76.2,
  stove_clearance: 457.2,
  stove_offset: 609.6,
  stove_bearing: 90,
  person_height: 1828.8,
  person_offset: 0,
  person_bearing: 0,
  cot_length: 1900,
  cot_width: 680,
  cot_height: 450,
  cot_offset: 914.4,
  cot_bearing: 270,
};

const NUMERIC_FIELDS = (Object.keys(DEFAULT_TEEPEE_INPUTS) as Array<keyof TeepeeInputs>).filter(
  (k) => typeof DEFAULT_TEEPEE_INPUTS[k] === 'number',
);
const NON_NEGATIVE: Array<keyof TeepeeInputs> = [
  'seam_allowance', 'hem', 'overlap', 'apex_cut', 'cut_radius',
  'stove_offset', 'person_offset', 'cot_offset',
  'stove_leg', 'pipe_diameter', 'stove_clearance',
];
const POSITIVE: Array<keyof TeepeeInputs> = [
  'tarp_width', 'tarp_length', 'target_diameter', 'target_height', 'fabric_width',
  'door_height', 'door_width',
  'stove_length', 'stove_width', 'stove_height',
  'person_height', 'cot_length', 'cot_width', 'cot_height',
];
const ENUMS: Array<[keyof TeepeeInputs, readonly string[]]> = [
  ['mode', ['forward', 'reverse']],
  ['units', ['ft', 'm']],
  ['join_edge', ['long', 'short']],
  ['reverse_by', ['height', 'angle']],
];

const words = (field: string): string => field.replace(/_/g, ' ');

export function validateTeepeeInputs(i: TeepeeInputs): TeepeeWarning[] {
  const errors: TeepeeWarning[] = [];
  const fail = (field: keyof TeepeeInputs, rule: string, message: string): void => {
    errors.push({ id: `${field}-${rule}`, severity: 'error', field, message });
  };
  for (const [field, allowed] of ENUMS) {
    if (!allowed.includes(i[field] as string)) {
      fail(field, 'invalid', `${words(field)} must be one of: ${allowed.join(', ')}.`);
    }
  }
  for (const field of NUMERIC_FIELDS) {
    const v = i[field] as number;
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      fail(field, 'not-finite', `${words(field)} must be a finite number.`);
    } else if (POSITIVE.includes(field) && !(v > 0)) {
      fail(field, 'not-positive', `${words(field)} must be greater than zero.`);
    } else if (NON_NEGATIVE.includes(field) && v < 0) {
      fail(field, 'negative', `${words(field)} cannot be negative.`);
    } else if (
      (field === 'sector_angle' || field === 'target_angle') &&
      (v < MIN_SECTOR_ANGLE || v > MAX_SECTOR_ANGLE)
    ) {
      fail(field, 'out-of-range', `${words(field)} must be between ${MIN_SECTOR_ANGLE} and ${MAX_SECTOR_ANGLE} degrees.`);
    } else if (field === 'tarp_count' && !(Number.isInteger(v) && v >= 1 && v <= 3)) {
      fail(field, 'invalid', 'tarp count must be a whole number from 1 to 3.');
    }
  }
  return errors;
}

function failure(errors: TeepeeWarning[]): TeepeeResult {
  return { ok: false, errors };
}

function badCone(): TeepeeWarning {
  return {
    id: 'overlap-no-cone',
    severity: 'error',
    field: 'overlap',
    message: 'With these hem, overlap and apex cut the sector cannot close into a cone. Reduce them.',
  };
}

export function computeTeepee(i: TeepeeInputs): TeepeeResult {
  const errors = validateTeepeeInputs(i);
  if (errors.length > 0) return failure(errors);

  const a: ConeAllowances = { hem: i.hem, overlap: i.overlap, apexCut: i.apex_cut };
  let cone: ConeGeometry | null;
  let layout: SectorLayout;
  let reverse: TeepeeModel['reverse'] = null;
  // True when a planned radius, not the sheet, sets the size (so sheet-limit warnings do not apply).
  let cappedByPlan = false;

  if (i.mode === 'forward') {
    const sheet = joinSheets(i.tarp_width, i.tarp_length, i.tarp_count, i.join_edge, i.seam_allowance);
    if (!(sheet.short > 0)) {
      return failure([{
        id: 'seam_allowance-too-big',
        severity: 'error',
        field: 'seam_allowance',
        message: 'The seam allowance takes more than the joined tarps are wide, so no sheet is left. Reduce the seam allowance or join fewer tarps.',
      }]);
    }
    const fit = maxCutRadius(sheet.long, sheet.short, i.sector_angle);
    // A planned size (cut_radius) caps the radius; 0 means use as much of the sheet as it takes.
    const radius = i.cut_radius > 0 ? Math.min(i.cut_radius, fit.radius) : fit.radius;
    cappedByPlan = radius < fit.radius - 1e-6;
    const placement = { ...fit, radius };
    cone = coneFromSector(radius, i.sector_angle, a);
    if (!cone) return failure([badCone()]);
    layout = layoutSector(sheet, radius, i.sector_angle, placement);
  } else {
    const sector =
      i.reverse_by === 'height'
        ? sectorForDiameterHeight(i.target_diameter, i.target_height, a)
        : sectorForDiameterAngle(i.target_diameter, i.target_angle, a);
    if (!sector) return failure([badCone()]);
    if (!(sector.cutAngle >= MIN_SECTOR_ANGLE && sector.cutAngle <= MAX_SECTOR_ANGLE)) {
      const needs = formatAngle(sector.cutAngle);
      const advice = sector.cutAngle < MIN_SECTOR_ANGLE ? 'Lower' : 'Raise';
      return failure([{
        id: 'target_height-angle-range',
        severity: 'error',
        field: 'target_height',
        message: `That height needs a ${needs} sector; the calculator covers ${MIN_SECTOR_ANGLE}–${MAX_SECTOR_ANGLE}°. ${advice} the height.`,
      }]);
    }
    cone = coneFromSector(sector.cutRadius, sector.cutAngle, a);
    if (!cone) return failure([badCone()]);
    const box = sectorBox(sector.cutRadius, sector.cutAngle);
    const sheet = {
      long: Math.max(box.width, box.depth),
      short: Math.min(box.width, box.depth),
      seamsOn: null,
      seamOffsets: [],
    };
    const placement = maxCutRadius(sheet.long, sheet.short, sector.cutAngle);
    layout = layoutSector(sheet, sector.cutRadius, sector.cutAngle, placement);
    reverse = planReverse(sector.cutRadius, sector.cutAngle, a, i.seam_allowance, i.fabric_width);
  }

  const door = doorFor(cone, i.door_height, i.door_width);
  const jack = jackFor(cone, layout, i);
  const fit = sceneFit(cone, i);

  const len = (mm: number, size: 'big' | 'small' = 'big'): string => formatLength(mm, i.units, size);
  const warnings: TeepeeWarning[] = [];
  if (i.overlap === 0) {
    warnings.push({
      id: 'no-overlap', severity: 'info', field: 'overlap',
      message: 'The straight edges only just meet. Add 4–6 in of overlap so the door seam seals.',
    });
  }
  if (cone.wallAngle < 35) {
    warnings.push({
      id: 'shallow-wall', severity: 'warning',
      message: `The walls rise at only ${formatAngle(cone.wallAngle)}, so they shed rain and snow poorly.`,
    });
  }
  if (cone.topHeight > 3048 /* 10 ft */) {
    warnings.push({
      id: 'long-pole', severity: 'warning',
      message: `The pole would be ${len(cone.topHeight)} long. A pole over 10 ft is hard to find; use a larger angle or hang the apex.`,
    });
  }
  if (cone.height < i.person_height) {
    warnings.push({
      id: 'sitting-height', severity: 'info',
      message: `The tent peaks at ${len(cone.height)}, lower than the ${len(i.person_height)} person, so standing room is only near the centre or none.`,
    });
  }
  if (i.mode === 'forward' && !cappedByPlan && layout.limitedBy === 'across') {
    warnings.push({
      id: 'short-side-limits', severity: 'info', field: 'sector_angle',
      message: 'The depth of the sheet limits the radius; a smaller angle would use more of the long edge.',
    });
  }
  if (door.topWidth < 300) {
    warnings.push({
      id: 'crawl-door', severity: 'info', field: 'door_height',
      message: `The door narrows to ${len(door.topWidth, 'small')} at the top, so it is a crawl-through door.`,
    });
  }
  const fitInfo = {
    stove: ['stove-clearance', 'stove_offset', 'The stove'],
    person: ['person-fit', 'person_offset', 'The person'],
    cot: ['cot-fit', 'cot_offset', 'The cot'],
  } as const;
  for (const o of fit.objects) {
    if (o.fits) continue;
    const [id, field, subject] = fitInfo[o.id];
    const required = o.id === 'stove' ? i.stove_clearance : 0;
    warnings.push({
      id, severity: 'warning', field,
      message: o.clearance < 0
        ? `${subject} pokes through the fabric by ${len(-o.clearance, 'small')}. Move it toward the centre.`
        : `${subject} is only ${len(o.clearance, 'small')} from the fabric but needs ${len(required, 'small')}. Move it toward the centre.`,
    });
  }
  if (jack?.throughApex) {
    warnings.push({
      id: 'pipe-apex', severity: 'info',
      message: 'The pipe leaves through the apex, so there is no centre pole; cut the apex opening for it.',
    });
  }
  warnings.push({
    id: 'poly-melts', severity: 'info',
    message: 'Poly tarp melts. The stove jack needs a heat-proof patch at least 18 in square and the pipe a spark arrestor well above the fabric.',
  });

  const model: TeepeeModel = {
    ok: true,
    inputs: i,
    cone,
    layout,
    door,
    jack,
    fit,
    leftovers: leftovers(layout, cone),
    poleLength: cone.topHeight,
    reverse,
    warnings,
  };
  return model;
}

/** Forward inputs that reproduce a reverse plan on a chosen tarp option. */
export function forwardInputsFor(i: TeepeeInputs, option: TarpOption, cutAngle: number, cutRadius = 0): TeepeeInputs {
  return {
    ...i,
    mode: 'forward',
    tarp_width: option.tarp.width,
    tarp_length: option.tarp.length,
    tarp_count: option.count,
    join_edge: option.joinEdge ?? i.join_edge,
    // Four decimals: rounding to a tenth can tip a zero-spare plan just under the target.
    sector_angle: Math.round(cutAngle * 1e4) / 1e4,
    // The planned radius, so a bigger tarp still gives the tent that was planned (0 = fill the tarp).
    cut_radius: cutRadius,
  };
}
