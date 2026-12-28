/**
 * Teepee (hot-tent tarp tipi) calculator: the shared contract.
 *
 * Every length is in millimetres and every angle in degrees unless a name says
 * otherwise. The maths module, the cut diagram, the 3D scene and the page all
 * meet at these types; see docs/plans/2026-12-21-teepee-calculator.md.
 */

export const MM_PER_IN = 25.4;
export const MM_PER_FT = 304.8;

/** Display system. `ft`: big lengths in feet, small ones in inches. `m`: metres and centimetres. */
export type TeepeeUnits = 'ft' | 'm';

/** Which way the calculator runs. */
export type TeepeeMode = 'forward' | 'reverse';

export interface TeepeeInputs {
  mode: TeepeeMode;
  units: TeepeeUnits;

  // ── Forward: the tarp you have ─────────────────────────────────────────────
  /** Measured size of ONE tarp. Either order; the model sorts them. */
  tarp_width: number;
  tarp_length: number;
  /** 1 = a single tarp; 2 or 3 = identical tarps sewn edge to edge. */
  tarp_count: number;
  /** Which edges the tarps are joined along (their long edges or their short edges). Ignored when tarp_count is 1. */
  join_edge: 'long' | 'short';
  /** Sector angle that is CUT from the sheet (before the overlap is taken up). 120–330. */
  sector_angle: number;
  /** Cut radius to use on the tarp, mm. 0 = as large as the tarp takes; a planned size sets it. */
  cut_radius: number;

  // ── Reverse: the tent you want ─────────────────────────────────────────────
  target_diameter: number;
  /** Fix the height (the sector angle follows) or fix the sector angle (the height follows). */
  reverse_by: 'height' | 'angle';
  target_height: number;
  target_angle: number;
  /** Usable width of yard goods for the sewn-strip and gore plans. */
  fabric_width: number;

  // ── Allowances (both directions) ───────────────────────────────────────────
  /** Hem turned up along the arc; the finished slant is the cut radius minus this. */
  hem: number;
  /** How far the two straight edges overlap at the finished hem, measured along the hem arc. */
  overlap: number;
  /** Slant radius of the piece cut away at the apex (smoke hole / pipe / pole cap). 0 = none. */
  apex_cut: number;
  /** Seam allowance per piece on every sewn join (joined tarps, strips, gores). */
  seam_allowance: number;

  // ── Door ───────────────────────────────────────────────────────────────────
  /** Vertical height of the door opening. */
  door_height: number;
  /** Width of the door opening at the hem. */
  door_width: number;

  // ── Scene objects ──────────────────────────────────────────────────────────
  stove_length: number;
  stove_width: number;
  /** Firebox height (without legs). */
  stove_height: number;
  stove_leg: number;
  pipe_diameter: number;
  /** Required gap between the stove body and the fabric. */
  stove_clearance: number;
  /** Horizontal distance from the tent centre to the stove centre. */
  stove_offset: number;
  /** Bearing round the tent, degrees counter-clockwise seen from above; 0 = towards the door. */
  stove_bearing: number;
  person_height: number;
  person_offset: number;
  person_bearing: number;
  cot_length: number;
  cot_width: number;
  cot_height: number;
  cot_offset: number;
  cot_bearing: number;
}

/** The cone a cut sector closes into. */
export interface ConeGeometry {
  /** String-compass radius marked on the tarp. */
  cutRadius: number;
  /** Finished slant height: cutRadius − hem. */
  slant: number;
  /** Sector angle cut from the sheet. */
  cutAngle: number;
  /** Sector angle left after the overlap: cutAngle − overlap/slant (in radians, shown in degrees). */
  effectiveAngle: number;
  /** Floor radius. */
  baseRadius: number;
  diameter: number;
  /** Height of the notional apex above the floor. */
  height: number;
  /** Wall angle from the horizontal. */
  wallAngle: number;
  /** Floor area, mm². */
  floorArea: number;
  /** Radius of the opening left by the apex cut (0 when apex_cut is 0). */
  apexOpeningRadius: number;
  /** Height of the fabric's top edge: height × (1 − apex_cut/slant). */
  topHeight: number;
}

export interface Point2 { x: number; y: number }

/** A sewn seam between joined tarps, drawn on the sheet. */
export interface SheetSeam {
  /** `across`: the seam runs up the sheet at x = offset. `along`: it runs parallel to the base edge at y = offset. */
  axis: 'across' | 'along';
  offset: number;
}

/**
 * Where the sector sits on the sheet. Sheet coordinates: origin at the
 * bottom-left corner, x along the base edge (the edge the sector is centred
 * on), y in from that edge. The sector's bisector always points along +y.
 */
export interface SectorLayout {
  /** Sheet size along the base edge. */
  sheetAlong: number;
  /** Sheet size in from the base edge. */
  sheetAcross: number;
  /** True when the base edge is the sheet's SHORT side. */
  rotated: boolean;
  /** What stops the radius growing: the base edge (`along`) or the depth (`across`). */
  limitedBy: 'along' | 'across';
  /** The compass centre. y is 0 for angles ≤ 180 (the centre is on the edge). */
  apex: Point2;
  /** End of the right-hand straight cut (direction 90 − cutAngle/2 from +x). */
  edgeB: Point2;
  /** End of the left-hand straight cut (direction 90 + cutAngle/2 from +x). */
  edgeA: Point2;
  /** Bounding box of the sector. */
  box: { width: number; depth: number };
  seams: SheetSeam[];
}

export interface DoorResult {
  /** Door opening as a wedge angle at the apex, degrees: door_width / baseRadius (radians). */
  wedgeAngle: number;
  /** Distance up the straight edge from the finished hem to the top of the door. */
  slantHeight: number;
  /** Distance from the apex down the straight edge to the top of the door: slant − slantHeight. */
  topFromApex: number;
  /** Width of the opening at its top. */
  topWidth: number;
  /** Door height actually used (clamped to 90 % of the cone height and to the fabric's top edge). */
  height: number;
}

export interface JackResult {
  /** The pipe rises within one pipe diameter of the centre line, so it leaves through the apex, not the wall. */
  throughApex: boolean;
  /** Horizontal distance from the centre line to the pipe centre. */
  pipeOffset: number;
  /** Bearing of the pipe (same convention as stove_bearing). */
  bearing: number;
  /** Height above the floor where the pipe centre meets the fabric. */
  height: number;
  /** Distance from the apex down the fabric to the hole centre. */
  slantFromApex: number;
  /** Hole across the slope: pipe diameter + 2 × 25.4 mm gap. */
  holeMinor: number;
  /** Hole up and down the slope: holeMinor / cos(wallAngle). */
  holeMajor: number;
  /** Side of the square heat-proof patch: the larger of 457.2 mm (18 in) and holeMajor + 150 mm. */
  patchSize: number;
  /** Hole centre on the sheet, for the cut diagram. Null when it leaves through the apex. */
  sheetPoint: Point2 | null;
}

export type SceneObjectId = 'stove' | 'person' | 'cot';

export interface ObjectFit {
  id: SceneObjectId;
  /** Centre of the footprint in plan (x towards the door, y to its left seen from above). */
  center: Point2;
  /** Footprint size along the radial direction and across it. */
  radial: number;
  tangential: number;
  /** Top of the object above the floor. */
  top: number;
  /** Smallest perpendicular distance from the object's top corners to the fabric. Negative: it pokes through. */
  clearance: number;
  /** clearance ≥ 0 (stove: clearance ≥ stove_clearance). */
  fits: boolean;
}

export interface SceneFit {
  objects: ObjectFit[];
  /** Radius of the floor circle where the person can stand upright (person_height + 50 mm of hat). 0 when the tent is too low. */
  standingRadius: number;
}

export interface Leftover {
  id: 'far-strip' | 'side-strips' | 'corners' | 'mouth-wedge';
  label: string;
  /** How many identical pieces. */
  count: number;
  /** Bounding size of one piece. */
  width: number;
  length: number;
  /** Area of one piece, mm². */
  area: number;
  /** What it is good for. */
  use: string;
}

export interface TarpSize {
  id: string;
  /** e.g. `16 × 20 ft` */
  label: string;
  system: 'us' | 'metric';
  /** Short side. */
  width: number;
  /** Long side. */
  length: number;
}

export interface TarpOption {
  tarp: TarpSize;
  /** 1 for a single tarp. */
  count: number;
  joinEdge: 'long' | 'short' | null;
  /** Sheet after seams: short × long. */
  sheetShort: number;
  sheetLong: number;
  /** Largest radius this sheet takes at the plan's cut angle. */
  maxCutRadius: number;
  /** maxCutRadius − the radius needed. ≥ 0 for every option listed as fitting. */
  spareRadius: number;
  /** Total tarp area bought, mm². */
  area: number;
}

export interface NearMiss {
  tarp: TarpSize;
  /** The cone that tarp makes at the plan's cut angle, with the same allowances. */
  cone: ConeGeometry;
}

export interface StripPlan {
  /** Number of fabric widths sewn side by side. */
  count: number;
  /** `along`: strips run parallel to the base edge. `across`: at right angles to it. */
  direction: 'along' | 'across';
  /** Cut length of each strip, rounded up to 25.4 mm, in sheet order from the base edge (or from the left). */
  lengths: number[];
  totalLength: number;
}

export interface GorePlan {
  /** Number of identical wedge panels. */
  count: number;
  /** Apex angle of one gore: cutAngle / count. */
  apexAngle: number;
  /** Straight-line width of one gore at the cut radius, without allowance. */
  hemChord: number;
  /** hemChord + 2 × seam_allowance. */
  cutWidth: number;
  /** Gore length: the cut radius. */
  cutLength: number;
  /** Gores that nest head to tail across one fabric width. */
  perRow: number;
  /** Fabric to buy: ceil(count / perRow) × cutLength. */
  totalLength: number;
}

export interface ReversePlan {
  /** Smallest rectangle the sector fits: short × long. */
  minTarp: { short: number; long: number };
  /** Up to three standard tarps that take the sector whole, smallest area first. */
  singleTarps: TarpOption[];
  /** The best standard tarp that is too small, and the tent it would make. Null when none is smaller. */
  nearMiss: NearMiss | null;
  /** Up to three plans of 2 or 3 identical standard tarps sewn together, smallest total area first. */
  joinedTarps: TarpOption[];
  strips: StripPlan | null;
  gores: GorePlan | null;
}

export interface TeepeeWarning {
  id: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  /** Key of the TeepeeInputs field it refers to. */
  field?: keyof TeepeeInputs;
}

export interface TeepeeModel {
  ok: true;
  inputs: TeepeeInputs;
  cone: ConeGeometry;
  /** Forward: on the tarp(s) entered. Reverse: on the minimum rectangle. */
  layout: SectorLayout;
  door: DoorResult;
  /** Null only when the stove is switched off by a zero pipe diameter. */
  jack: JackResult | null;
  fit: SceneFit;
  leftovers: Leftover[];
  /** Pole from the ground to the fabric top: cone.topHeight. */
  poleLength: number;
  /** Null in forward mode. */
  reverse: ReversePlan | null;
  warnings: TeepeeWarning[];
}

export interface TeepeeFailure {
  ok: false;
  errors: TeepeeWarning[];
}

export type TeepeeResult = TeepeeModel | TeepeeFailure;

// ── v2: goals and saved tarps ────────────────────────────────────────────────

/** The page's three starting points. `most`: use most of one tarp. `size`: build to a size. `angle`: pick my own angle. */
export type TeepeeGoal = 'most' | 'size' | 'angle';

export type TarpGoalId = 'biggest-floor' | 'tallest' | 'standing';

/** One of the three ways to cut a single tarp, offered side by side. */
export interface TarpGoalOption {
  id: TarpGoalId;
  title: string;
  /** One line on what this option trades away. */
  note: string;
  /** Whole-degree cut angle; null when no angle meets the option's condition (no standing room in this tarp). */
  angle: number | null;
  cone: ConeGeometry | null;
  /** Share of the tarp's area left outside the sector, 0–100. */
  wastePercent: number | null;
}

/** A tarp the user owns, kept in the browser. */
export interface SavedTarp {
  id: string;
  /** e.g. "16x20 brown" */
  label: string;
  /** Short side. */
  width: number;
  /** Long side. */
  length: number;
}

/** Whether a saved tarp takes a wanted sector. */
export interface SavedTarpCheck {
  tarp: SavedTarp;
  fits: boolean;
  /** When it fits: share of the tarp's area beyond the minimum rectangle, 0–100. 0 when it does not fit. */
  sparePercent: number;
  /** When it does not fit: how much longer the long side would have to be (0 if that side is enough). */
  shortLong: number;
  /** Likewise for the short side. */
  shortShort: number;
}
