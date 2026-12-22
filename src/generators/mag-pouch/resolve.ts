/**
 * Mag Pouch Generator — resolve every derived dimension in ONE place.
 *
 * `buildPattern`, `toPouchSpec`, the BOM and the step text all read from the
 * object this returns, so the drawing and the cut list cannot disagree
 * (CLAUDE.md, Convention B). Inputs are inches; the resolved record carries
 * inches for display and mm for geometry.
 *
 * Vault provenance for the rules encoded here:
 *  - PALS grid quantization: mag-pouches/pals-grid-vs-cell-width.md
 *  - face per cell ≈ mag_w + 2·mag_t + ease: rigs/micro-rig-mag-cell-sizing.md
 *  - .308 span 3.5": rigs/mag-cell-width-308.md
 *  - AK face hem +0.75": mag-pouches/mag-pouch-ak-variant-hemmed-face.md
 *  - coverage 0.7–0.8: rigs/microrig-velcro-dot-retention.md
 *  - lid = wrap + purchase: rigs/subgun-lid-pull-channel.md
 */

import type { MagPouchInputs, MagPouchConstruction, BottomStyle, RetentionStyle } from './types.js';
import type { MagazinePlatform } from './magazines.js';
import { getMagazine } from './magazines.js';
import { stackedCellGeometry, WRAP_ALLOWANCE_MM, CRADLE_END_MM } from '../../lib/pouch-engine/fit/stacked.js';
import type { StackedCellPieceParams, StackedBackParams } from '../../lib/pouch-engine/construction/stackedCells.js';
import type { LidStyle, LidFrontClosure, RemovableLidParams } from '../../lib/pouch-engine/components/removableLid.js';
import {
  DEFAULT_CELLS_DEEP,
  DEFAULT_BACK_HEIGHT_ABOVE_POUCH_IN,
  STACK_CRADLE_WIDTH_IN,
  DEFAULT_PULL_TAB_LENGTH_IN,
  DEFAULT_EASE_WIDTH_IN,
  DEFAULT_EASE_DEPTH_IN,
  DEFAULT_EXPOSED_PERCENTAGE,
  DEFAULT_HOOK_LENGTH_IN,
  DEFAULT_LOOP_LENGTH_IN,
  DEFAULT_CLOSURE_OVERLAP_IN,
  DEFAULT_CONSTRUCTION,
  DEFAULT_CELL_COUNT,
  PALS_PITCH_IN,
  R308_CELL_SPAN_IN,
  DEFAULT_FACE_EASE_IN,
  DEFAULT_BACK_HEM_IN,
  DEFAULT_FACE_END_HEM_IN,
  AK_FACE_HEM_IN,
  DEFAULT_BOTTOM_STYLE,
  DEFAULT_PULL_CHANNEL_DEPTH_IN,
  DEFAULT_SEAM_ALLOWANCE_IN,
  HOURGLASS_INSET_IN,
  DEFAULT_LID_ROOT_HOOK_IN,
  DEFAULT_LID_ROOT_TRAVEL_IN,
} from './defaults.js';

export const IN_TO_MM = 25.4;
export const inToMm = (v: number): number => v * IN_TO_MM;

export interface MagDimsIn {
  width: number;
  thickness: number;
  height: number;
}

export interface ResolvedMagPouch {
  construction: MagPouchConstruction;
  platform: MagazinePlatform;
  magIn: MagDimsIn;
  retention: RetentionStyle;
  hasFlap: boolean;
  isPalsMount: boolean;
  cellCount: number;
  /** Cell span across the back, inches. */
  cellSpanIn: number;
  /** Span the magazine would want before grid snapping, inches. */
  nominalSpanIn: number;
  /** True when the span was rounded up to the PALS grid. */
  spanSnappedToGrid: boolean;
  /** Distance from the span to the nearest 1.5" multiple, inches (0 = on grid). */
  gridErrorIn: number;
  palsColumns: number;
  facePerCellIn: number;
  puckerPerSideIn: number;
  coverage: number;
  pouchHeightIn: number;
  exposedHeightIn: number;
  easeWidthIn: number;
  easeDepthIn: number;
  cellDepthIn: number;
  flapLengthIn: number;
  /** Two-deep lid: how far the lid climbs behind the standing magazines above the back, inches (0 otherwise). */
  lidClimbIn: number;
  /** Two-deep lid: how far it comes down the front to the front pouch mouth, inches (0 otherwise). */
  lidDownIn: number;
  /** Two-deep lid: the length the card works out (climb + stack depth + down + closure reach + pull channel), inches; `flapLengthIn` differs only when `flap_length` is entered. */
  lidComputedIn: number;
  /** Lid tip folded back to form the finger channel, inches (0 = none). Included in flapLengthIn. */
  pullChannelDepthIn: number;
  /** Extra side-seam inset per side for the hourglass look, inches (0 = off). */
  hourglassInsetIn: number;
  hookLengthIn: number;
  loopLengthIn: number;
  /** True when loop_length was not entered (a removable lid then lets the component default, hook + travel, apply). */
  loopLengthDefaulted: boolean;
  closureOverlapIn: number;
  backHemIn: number;
  faceEndHemIn: number;
  akFaceHem: boolean;
  bottomStyle: BottomStyle;
  facePals: boolean;
  interiorLoop: boolean;
  seamAllowanceIn: number;
  /** Magazines deep per cell (1 or 2). */
  cellsDeep: number;
  /** Stacked-cell geometry when cellsDeep is 2 (rigs/stacked-mag-cell-geometry.md), else null. */
  stacked: StackedCellIn | null;
  /** Wrap allowance used for the front cell mark (inches). */
  wrapAllowanceIn: number;
  /** Back height above the rear pouch mouth, inches (two-deep; 0 otherwise). */
  backHeightAbovePouchIn: number;
  /** True when back_height_above_pouch was not entered (the default is in use). */
  backHeightAbovePouchDefaulted: boolean;
  /** The back_height_above_pouch the user entered, inches (undefined when not entered). A removable lid may raise it. */
  backHeightAbovePouchEnteredIn: number | undefined;
  /** True when wrap_allowance was not entered. */
  wrapAllowanceDefaulted: boolean;
  /** Finished back height, inches: pouch height, plus the height above the pouch on a two-deep card or the raised back of a removable lid. */
  backHeightIn: number;
  /** Magazines the card carries: cells × cells deep. */
  magazineCount: number;
  /** 'removable' only when lid_style asks for it on a pleated card with the Velcro lid; else 'sewn'. */
  lidStyle: LidStyle;
  /** Removable lid front closure ('velcro' for every other lid). */
  lidFrontClosure: LidFrontClosure;
  /** Removable lid hook patch height, inches. */
  lidRootHookIn: number;
  /** Removable lid travel, inches. */
  lidRootTravelIn: number;
  /** Removable lid: how far the back stands above the cell tops, inches (hook + travel; 0 for a sewn lid). */
  lidBackRiseIn: number;
}

/** The engine's stacked-cell block (`pouch-engine/fit/stacked.ts`, mm) in this generator's inches. */
export interface StackedCellIn {
  stackEase: number;
  wrapAllowance: number;
  rearCellWidth: number;
  frontCellMark: number;
  stackDepth: number;
  pouchHeight: number;
  exposedHeight: number;
}

/** Vault default wrap allowance, inches (unsettled on camera: mock-derived). */
export const DEFAULT_WRAP_ALLOWANCE_IN = WRAP_ALLOWANCE_MM / IN_TO_MM;

/**
 * Two-deep cell numbers from the shared engine block. The note's mag_depth is
 * this generator's magazine width (across the back), mag_thick its thickness
 * and mag_length its height.
 */
export function stackedCellInches(
  magIn: MagDimsIn,
  opts: { cellsDeep: number; wrapAllowanceIn: number; coverage: number },
): StackedCellIn {
  const g = stackedCellGeometry({
    depth: magIn.width * IN_TO_MM,
    thickness: magIn.thickness * IN_TO_MM,
    length: magIn.height * IN_TO_MM,
    cellsDeep: opts.cellsDeep,
    wrapAllowance: opts.wrapAllowanceIn * IN_TO_MM,
    coverage: opts.coverage,
  });
  const inch = (mm: number) => mm / IN_TO_MM;
  return {
    stackEase: inch(g.stackEase),
    wrapAllowance: inch(g.wrapAllowance),
    rearCellWidth: inch(g.rearCellWidth),
    frontCellMark: inch(g.frontCellMark),
    stackDepth: inch(g.stackDepth),
    pouchHeight: inch(g.pouchHeight),
    exposedHeight: inch(g.exposedHeight),
  };
}

/**
 * Resolve magazine dimensions (inches) and platform.
 * @throws {Error} on an unknown preset or missing custom dimensions.
 */
export function resolveMagazine(inputs: MagPouchInputs): { dims: MagDimsIn; platform: MagazinePlatform } {
  if (inputs.magazine.mode === 'predefined') {
    const id = inputs.magazine.presetId ?? '';
    const entry = getMagazine(id);
    if (!entry) {
      throw new Error(`Unknown magazine preset "${id}". Use one of the predefined IDs from magazines.ts.`);
    }
    return {
      dims: { width: entry.width, thickness: entry.thickness, height: entry.height },
      platform: entry.platform,
    };
  }
  const { width, thickness, height, units } = inputs.magazine;
  if (width === undefined || thickness === undefined || height === undefined) {
    throw new Error('Custom magazine must specify width, thickness, and height.');
  }
  const toIn = (v: number) => ((units ?? 'in') === 'mm' ? v / IN_TO_MM : v);
  return {
    dims: { width: toIn(width), thickness: toIn(thickness), height: toIn(height) },
    platform: inputs.magazine.platform ?? 'custom',
  };
}

/** Round `value` up to the next multiple of `pitch` (tolerant of float dust). */
export function snapUpToGrid(value: number, pitch: number): number {
  return Math.ceil(value / pitch - 1e-9) * pitch;
}

/** Distance to the nearest grid multiple. */
export function gridError(value: number, pitch: number): number {
  const r = value / pitch;
  return Math.abs(r - Math.round(r)) * pitch;
}

export function isFlapRetention(r: RetentionStyle): boolean {
  return r === 'flap_velcro' || r === 'flap_snap' || r === 'flap_fastex';
}

export function resolveMagPouch(inputs: MagPouchInputs): ResolvedMagPouch {
  const { dims: magIn, platform } = resolveMagazine(inputs);
  const construction = inputs.construction ?? DEFAULT_CONSTRUCTION;
  const cellCount = inputs.cell_count ?? DEFAULT_CELL_COUNT;
  const easeWidthIn = inputs.ease_width ?? DEFAULT_EASE_WIDTH_IN;
  const easeDepthIn = inputs.ease_depth ?? DEFAULT_EASE_DEPTH_IN;
  const coverage = inputs.exposed_percentage ?? DEFAULT_EXPOSED_PERCENTAGE;
  const isPalsMount = inputs.attachment === 'pals' || inputs.attachment === 'molle';

  // ── Stacked (two-deep) cells: the magazine stands flat side out ────────────
  const cellsDeep = inputs.cells_deep ?? DEFAULT_CELLS_DEEP;
  const wrapAllowanceIn = inputs.wrap_allowance ?? DEFAULT_WRAP_ALLOWANCE_IN;
  const stacked =
    cellsDeep > 1 && construction === 'pleated_card'
      ? stackedCellInches(magIn, { cellsDeep, wrapAllowanceIn, coverage })
      : null;

  // ── Cell span: the grid, not the magazine, sizes a PALS-mounted cell ──────
  // A two-deep rear cell is the magazine depth plus its ease, never snapped.
  const nominalSpanIn = stacked ? stacked.rearCellWidth : platform === 'rifle_308' ? R308_CELL_SPAN_IN : magIn.width + easeWidthIn;
  let cellSpanIn: number;
  let spanSnappedToGrid = false;
  if (stacked) {
    cellSpanIn = stacked.rearCellWidth;
  } else if (inputs.cell_span !== undefined) {
    cellSpanIn = inputs.cell_span;
  } else if (isPalsMount) {
    cellSpanIn = snapUpToGrid(nominalSpanIn, PALS_PITCH_IN);
    spanSnappedToGrid = cellSpanIn > nominalSpanIn + 1e-9;
  } else {
    cellSpanIn = nominalSpanIn;
  }
  const gridErrorIn = gridError(cellSpanIn, PALS_PITCH_IN);
  // A two-deep back is never on the grid, so count only the whole columns it covers:
  // rounding up would ask for more straps than the back is wide (.308 × 2: 6.8" is 4 columns, not 5).
  const columnsExact = (cellSpanIn * cellCount) / PALS_PITCH_IN;
  const palsColumns = Math.max(1, stacked ? Math.floor(columnsExact + 1e-9) : Math.round(columnsExact));

  // ── Face fabric per cell (pleated card) ──────────────────────────────────
  const facePerCellIn = inputs.face_per_cell ?? magIn.width + 2 * magIn.thickness + DEFAULT_FACE_EASE_IN;
  const puckerPerSideIn = (facePerCellIn - cellSpanIn) / 2;

  // ── Removable lid style (the back's height depends on it) ─────────────────
  const hasFlap = isFlapRetention(inputs.retention);
  const lidStyle: LidStyle =
    inputs.lid_style === 'removable' && construction === 'pleated_card' && inputs.retention === 'flap_velcro' ? 'removable' : 'sewn';
  const lidFrontClosure: LidFrontClosure = lidStyle === 'removable' && inputs.lid_front_closure === 'bungee' ? 'bungee' : 'velcro';
  const removable = lidStyle === 'removable';
  const lidRootHookIn = inputs.lid_root_hook ?? DEFAULT_LID_ROOT_HOOK_IN;
  const lidRootTravelIn = inputs.lid_root_travel ?? DEFAULT_LID_ROOT_TRAVEL_IN;
  // The back stands hook + travel above the cell tops so the loop field sits above the cells and dividers.
  const lidBackRiseIn = removable ? lidRootHookIn + lidRootTravelIn : 0;

  // ── Heights ───────────────────────────────────────────────────────────────
  const pouchHeightIn = magIn.height * coverage;
  const exposedHeightIn = magIn.height - pouchHeightIn;
  // Default: the back hem, so the top hem folds down into the strip above the mouth
  // and the rear pouch's top never lands on the doubled hem (1" at the default hem).
  const backHeightAbovePouchIn = stacked
    ? (removable
      ? Math.max(inputs.back_height_above_pouch ?? 0, lidBackRiseIn)
      : (inputs.back_height_above_pouch ?? inputs.back_hem ?? DEFAULT_BACK_HEIGHT_ABOVE_POUCH_IN))
    : 0;
  const cellDepthIn = magIn.thickness + easeDepthIn;

  // ── Lid ───────────────────────────────────────────────────────────────────
  const closureOverlapIn = inputs.closure_overlap ?? DEFAULT_CLOSURE_OVERLAP_IN;
  const hookLengthIn = inputs.hook_length ?? DEFAULT_HOOK_LENGTH_IN;
  const loopLengthIn = inputs.loop_length ?? DEFAULT_LOOP_LENGTH_IN;
  // A lid wrapping an object that stands proud climbs the exposed height behind it,
  // crosses the top, comes back DOWN the exposed height to the mouth, then overlaps
  // the face. (The 3D fold preview caught the missing second exposed height.)
  // One-piece lid: the tip folds back on itself to form the pull channel, so the
  // channel depth is cut on top of the wrap + purchase (rigs/subgun-lid-pull-channel.md).
  // A removable bungee lid pulls on the cord tab, so it has no pull channel.
  const pullChannelDepthIn = hasFlap && !(lidStyle === 'removable' && lidFrontClosure === 'bungee')
    ? (inputs.pull_channel_depth ?? (inputs.retention === 'flap_velcro' ? DEFAULT_PULL_CHANNEL_DEPTH_IN : 0))
    : 0;
  // Two deep: the lid climbs the rest of the magazine above the back, crosses the stack, comes down the front magazine.
  // A removable lid has no climb: its root lies up the raised back, so it only crosses the top and comes down the exposed height.
  const lidClimbIn = stacked && hasFlap && !removable ? Math.max(0, stacked.exposedHeight - backHeightAbovePouchIn) : 0;
  // Down the front: the exposed magazine, or the whole back height above the mouth when the back is taller than it.
  const lidDownIn = stacked && hasFlap ? (removable ? stacked.exposedHeight : Math.max(stacked.exposedHeight, backHeightAbovePouchIn)) : 0;
  const lidComputedIn = stacked && hasFlap
    ? (removable
      ? lidRootHookIn + stacked.stackDepth + lidDownIn + closureOverlapIn + pullChannelDepthIn
      : lidClimbIn + stacked.stackDepth + lidDownIn + closureOverlapIn + pullChannelDepthIn)
    : 0;
  // A removable lid: root hook + across the top + down the exposed height + reach + pull channel. An entered flap_length is ignored.
  const flapLengthIn = !hasFlap
    ? 0
    : removable
      ? (stacked ? lidComputedIn : lidRootHookIn + cellDepthIn + exposedHeightIn + closureOverlapIn + pullChannelDepthIn)
      : (inputs.flap_length ??
        (stacked ? lidComputedIn : 2 * exposedHeightIn + cellDepthIn + closureOverlapIn + pullChannelDepthIn));
  const hourglassInsetIn = inputs.hourglass_aesthetic ? HOURGLASS_INSET_IN : 0;

  // ── Card-only knobs ───────────────────────────────────────────────────────
  const backHemIn = inputs.back_hem ?? DEFAULT_BACK_HEM_IN;
  const faceEndHemIn = inputs.face_end_hem ?? DEFAULT_FACE_END_HEM_IN;
  const akFaceHem = inputs.ak_face_hem ?? platform === 'ak';
  const bottomStyle = inputs.bottom_style ?? DEFAULT_BOTTOM_STYLE;
  const facePals =
    construction === 'pleated_card' &&
    (stacked ? inputs.face_pals === true : (inputs.face_pals ?? true) || inputs.retention === 'open_top_bungee');
  const interiorLoop =
    construction === 'pleated_card'
      ? (inputs.interior_loop ?? true) || inputs.retention === 'velcro_dot' || inputs.retention === 'kydex_wedge'
      : inputs.retention === 'velcro_dot' || inputs.retention === 'kydex_wedge';

  return {
    cellsDeep,
    stacked,
    wrapAllowanceIn,
    backHeightAbovePouchIn,
    backHeightAbovePouchDefaulted: inputs.back_height_above_pouch === undefined,
    backHeightAbovePouchEnteredIn: inputs.back_height_above_pouch,
    wrapAllowanceDefaulted: inputs.wrap_allowance === undefined,
    // A removable lid's one-deep back stands hook + travel above the cell tops: PALS rows and mount straps use the whole back.
    backHeightIn: pouchHeightIn + (stacked ? backHeightAbovePouchIn : lidBackRiseIn),
    magazineCount: cellCount * (stacked ? cellsDeep : 1),
    construction,
    platform,
    magIn,
    retention: inputs.retention,
    hasFlap,
    isPalsMount,
    cellCount,
    cellSpanIn,
    nominalSpanIn,
    spanSnappedToGrid,
    gridErrorIn,
    palsColumns,
    facePerCellIn,
    puckerPerSideIn,
    coverage,
    pouchHeightIn,
    exposedHeightIn,
    easeWidthIn,
    easeDepthIn,
    cellDepthIn,
    flapLengthIn,
    lidClimbIn,
    lidDownIn,
    lidComputedIn,
    pullChannelDepthIn,
    hourglassInsetIn,
    hookLengthIn,
    loopLengthIn,
    loopLengthDefaulted: inputs.loop_length === undefined,
    closureOverlapIn,
    backHemIn,
    faceEndHemIn,
    akFaceHem,
    bottomStyle,
    facePals,
    interiorLoop,
    seamAllowanceIn: inputs.seamAllowance ?? DEFAULT_SEAM_ALLOWANCE_IN,
    lidStyle,
    lidFrontClosure,
    lidRootHookIn,
    lidRootTravelIn,
    lidBackRiseIn,
  };
}

/** True when the removable lid (not the sewn one) is drawn. */
export function hasRemovableLid(r: ResolvedMagPouch): boolean {
  return r.lidStyle === 'removable' && r.hasFlap && r.flapLengthIn > 0;
}

/**
 * Engine parameters (mm) for the removable lid of a resolved card, one deep or two deep.
 * One lid across all the cells: its root lies up the raised back, it crosses the cell depth (one deep) or
 * the stack depth (two deep), comes down the exposed height and reaches `closureOverlapIn` below the mouth.
 */
export function toRemovableLidParams(r: ResolvedMagPouch): RemovableLidParams {
  const st = r.stacked;
  const pitch = st ? st.rearCellWidth : r.cellSpanIn;
  const exposed = st ? st.exposedHeight : r.exposedHeightIn;
  return {
    finishedWidth: inToMm(pitch * r.cellCount),
    hem: inToMm(r.backHemIn),
    depth: inToMm(st ? st.stackDepth : r.cellDepthIn),
    down: inToMm(exposed),
    reach: inToMm(r.closureOverlapIn),
    pullChannelDepth: inToMm(r.pullChannelDepthIn),
    rootHook: inToMm(r.lidRootHookIn),
    rootTravel: inToMm(r.lidRootTravelIn),
    nominalRise: inToMm(exposed),
    columns: r.cellCount,
    columnPitch: inToMm(pitch),
    frontClosure: r.lidFrontClosure,
    frontHookLength: inToMm(r.hookLengthIn),
    // Only an entered loop_length overrides the component's default (hook + travel).
    ...(r.loopLengthDefaulted ? {} : { frontLoopLength: inToMm(r.loopLengthIn) }),
    frontFaceHeight: inToMm(st ? st.pouchHeight : r.pouchHeightIn),
    contents: 'magazine',
    // Where the front closure sits and what the root loop field starts from, in this card's own words.
    frontName: st ? 'the outer layer of each front pouch' : 'the outside of the outer half of the face',
    topLineName: st ? 'rear pouch mouth line' : 'cell-top line',
  };
}

/** AK face hem in inches, or 0. */
export function akFaceHemIn(r: ResolvedMagPouch): number {
  return r.akFaceHem ? AK_FACE_HEM_IN : 0;
}

/** mm parameter blocks for the engine's stacked-cell drawing, from a resolved two-deep card. Throws if `r.stacked` is null. */
export function toStackedParams(r: ResolvedMagPouch): { cells: StackedCellPieceParams; back: StackedBackParams } {
  if (!r.stacked) throw new Error('toStackedParams needs a two-deep pleated card (r.stacked is null).');
  const st = r.stacked;
  const stackDepth = inToMm(st.stackDepth);
  const rearCellWidth = inToMm(st.rearCellWidth);
  const pouchHeight = inToMm(st.pouchHeight);
  return {
    cells: {
      cellCount: r.cellCount,
      cellsDeep: 2,
      rearCellWidth,
      frontCellMark: inToMm(st.frontCellMark),
      wrapAllowance: inToMm(st.wrapAllowance),
      pouchHeight,
      stackDepth,
      cradleWidth: inToMm(STACK_CRADLE_WIDTH_IN),
      cradleLength: stackDepth + 2 * CRADLE_END_MM,
      cradleDrop: 0,
      splitPull: r.platform === 'ak',
      pullTabLength: inToMm(DEFAULT_PULL_TAB_LENGTH_IN),
      pullTabCount: r.magazineCount,
      cordCount: r.magazineCount,
      sets: 1,
      bungee: r.retention === 'open_top_bungee',
      cellVelcro: r.interiorLoop,
      frontCordAnchor: r.facePals ? 'face-pals' : 'bridge',
    },
    back: {
      cellCount: r.cellCount,
      rearCellWidth,
      pouchHeight,
      heightAbovePouch: inToMm(r.backHeightAbovePouchIn),
      backHem: inToMm(r.backHemIn),
      ...(r.hasFlap && r.flapLengthIn > 0 && r.lidStyle !== 'removable'
        ? { lid: { length: inToMm(r.flapLengthIn), pullChannelDepth: inToMm(r.pullChannelDepthIn), climb: inToMm(r.lidClimbIn), depth: stackDepth } }
        : {}),
    },
  };
}
