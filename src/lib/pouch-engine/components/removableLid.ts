/**
 * Removable lid component for the pouch engine.
 *
 * A sewn lid is the back panel continued upward. A removable lid is ONE separate
 * piece across all the cells. The back panel stands taller than the cells (the
 * back rise: hook + travel above the cell tops) and carries ONE continuous loop
 * field across its inside face (hem fold to hem fold), above the cell tops and
 * the dividers. The lid's
 * root end lies UP that raised back: the lid leaves the wall at a 90 degree bend
 * at the top of the magazines, runs forward over them and down the front. The
 * root section (the hook height) is above that bend, so the face touching the
 * wall is the lid's UNDERSIDE, and ONE continuous hook strip goes across the
 * underside of the root (an owner decision, round 3, 2026-12-22). The lid rides up and down by sliding its root on the field. Sourced
 * numbers: the 3" ROOT hook patch ("keeping 3" of purchase",
 * rigs/308-compatibility-synthesis.md) and a 6" loop field for 3" of travel
 * (rigs/lbv-rallyman-pouch.md). The 3" x 3" row of
 * reference/technique-oversized-loop-fields.md IS the sourced FRONT closure patch (not the
 * root). Only the "column pitch less 1/2"" clamp on the front patch width, the lid length
 * arithmetic and the cord closure (anchor 1.5" below the lid tip) are unsourced. The lid is one fixed length, so
 * sliding the root moves the tip by the same amount: the front loop field is
 * longer than its hook by the travel (capped by the pouch front) so the front
 * closure follows the lid. The front closes with Velcro (hook strip under the
 * lid tip, loop field on the pouch front) or with a shock cord loop that
 * stretches over a webbing stub on the lid tip (no pull channel, so nothing
 * holds the lid captive). The component owns the front closure pieces, BOM rows
 * and steps, so another generator can reuse it.
 *
 * Convention B: the lid is cut with its hems baked in, every cut edge carries
 * an explicit seam allowance of 0 and hem lines are `fold`-role edges. y = 0
 * is the lid ROOT end; the tip is the far (large y) end.
 *
 * Steps are returned with empty `dependsOn`; the caller fills them. The steps
 * that need the pouch still open are the root loop field (raised back
 * interior) and the front closure (pouch front); `lid-make` only needs the cut
 * fabric, and `lid-fit` needs the pouch closed.
 */
import type { Piece } from '../../pattern-engine/graph/Piece.js';
import type { Path } from '../../pattern-engine/graph/Path.js';
import type { Edge, EdgeId } from '../../pattern-engine/graph/Edge.js';
import { makeEdgeIdGen } from '../../pattern-engine/graph/Edge.js';
import type { Step } from '../../pattern-engine/instructions/Step.js';
import { resolveHem } from '../../pattern-engine/primitives/hem.js';
import { hemFold, rectCut, line, dim, fmtIn, strip } from '../draw.js';

const IN = 25.4;

export type LidStyle = 'sewn' | 'removable';
export type LidFrontClosure = 'velcro' | 'bungee';

export const LID_PIECE_ID = 'lid';
export const LID_ROOT_HOOK_ID = 'lid-root-hook';
export const LID_ROOT_LOOP_ID = 'lid-root-loop';
export const LID_FRONT_HOOK_ID = 'lid-front-hook';
export const LID_FRONT_LOOP_ID = 'lid-front-loop';
export const LID_BUNGEE_ID = 'lid-bungee';
export const LID_BUNGEE_TAB_ID = 'lid-bungee-tab';
/** Placement outline (on the lid) for the root hook strip, and the prefix of the per-column front hook strips. */
export const LID_ROOT_HOOK_MARK_ID = 'root-hook';
export const LID_FRONT_HOOK_MARK_ID = 'front-hook';
/** BOM row ids of the cord closure. */
const BOM_CORD_ID = 'lid-bungee-cord';
const BOM_TAB_ID = 'lid-bungee-tab-webbing';
const BOM_CORD_LOCK_ID = 'lid-cord-lock';

/** Step ids, in build order. */
export const LID_STEP_ROOT_LOOP = 'lid-root-loop';
export const LID_STEP_MAKE = 'lid-make';
export const LID_STEP_FRONT = 'lid-front';
export const LID_STEP_FIT = 'lid-fit';

export const DEFAULT_LID_BUNGEE_LENGTH_MM = 203.2; // 8", MOCK-DERIVED (no source)
/** 1" webbing tab folded over the lid tip, its stub catches the cord loop, 3.5". MOCK-DERIVED (no source). */
export const DEFAULT_LID_PULL_TAB_MM = 88.9;
/** Velcro front: hook strip under the lid tip, 3". */
export const DEFAULT_LID_FRONT_HOOK_MM = 76.2;
/** Velcro front: loop field on the pouch front when no travel is known (hook + 1"), 4". The lid's default is hook + travel. */
export const DEFAULT_LID_FRONT_LOOP_MM = 101.6;

/** The front patch stays this far inside the column pitch, mm (1/2" in all). */
const PATCH_CLEARANCE_MM = 0.5 * IN;
/** Shock cord width used by the stacked bungee strip, mm. */
const CORD_WIDTH_MM = 4;
/** The shock cord anchor sits this far below where the lid tip lands, mm (1.5"; unsourced). */
const CORD_BELOW_TIP_MM = 1.5 * IN;
/** The cord anchor stays this far above the bottom of the pouch front, mm (1/2"). */
const CORD_ABOVE_BOTTOM_MM = 0.5 * IN;
/** The cord warns when its anchor is less than this far below the lid tip, mm (1/2"). */
const CORD_MIN_DROP_MM = 0.5 * IN;
/** Root hook strip under this height keeps less than the sourced 3" of purchase, mm. */
const MIN_ROOT_HOOK_MM = 3 * IN;
/** At the top of the travel the lid tip must still reach this far below the mouth, mm (1"). */
const MIN_TOP_GRIP_MM = IN;
/** The cord tab sits this far above the lid's tip hem line, mm. */
const CORD_TAB_Y_MM = 12;
/** Below this front patch width, a Velcro front does not work, mm. */
const MIN_PATCH_MM = 0.5 * IN;

/** All mm. */
export interface RemovableLidParams {
  /** Total width of the cells the lid covers (cells x pitch); the lid's finished width. */
  finishedWidth: number;
  /** Hem on all four lid edges (baked in). */
  hem: number;
  /** Across the top of the contents. */
  depth: number;
  /** From the top, down the front to the mouth. */
  down: number;
  /** How far the closure reaches down the face below the mouth. */
  reach: number;
  /** 0 = none. */
  pullChannelDepth: number;
  /** Hook strip height on the underside of the lid root. */
  rootHook: number;
  /** Travel the loop field adds to the hook. */
  rootTravel: number;
  /** Height of the contents above the cell tops (where the lid bend sits at the nominal position). */
  nominalRise: number;
  /** Front closure count: one front patch or cord per column. The root strip and field are continuous. */
  columns: number;
  /** Column centre spacing (the cell width). */
  columnPitch: number;
  frontClosure: LidFrontClosure;
  /** Velcro front: hook strip under the lid tip, default 76.2. */
  frontHookLength?: number;
  /** Velcro front: loop field on the pouch front, default `frontHookLength + rootTravel` (the front follows the lid's travel). */
  frontLoopLength?: number;
  /** Velcro front: height of the pouch front the loop field can sit on, mm. The loop field is never longer than this. Default: no cap. */
  frontFaceHeight?: number;
  bungeeLength?: number;
  pullTabLength?: number;
  /** Noun for step text, default 'contents' (the mag pouch passes 'magazine'). */
  contents?: string;
  /** Where on the pouch the front closure goes, default 'the pouch front'. */
  frontName?: string;
  /** What the root loop field starts from, default 'top line of the pockets'. */
  topLineName?: string;
}

export interface RemovableLidGeometry {
  /** rootHook + rootTravel: how far the back must stand above the cell tops. */
  backRise: number;
  /** The loop field height on the raised back (= backRise). */
  loopField: number;
  /** depth + down + reach + pullChannelDepth: the lid past its root. */
  over: number;
  /** rootHook + over. */
  lidLength: number;
  cutW: number;
  cutH: number;
  /** finishedWidth: the width of the continuous root hook strip and root loop field (hem fold to hem fold). */
  rootWidth: number;
  /** min(front hook length, columnPitch - 1/2"): the FRONT patch width per column. */
  frontPatchWidth: number;
  /** Slide up from the nominal position: max(0, rootTravel - nominalRise). */
  travelUp: number;
  /** Slide down from the nominal position: min(nominalRise, rootTravel). */
  travelDown: number;
  /** The contents stand higher than the travel: the root would overhang the back top at the nominal position. */
  proud: boolean;
  /** Velcro front: the loop field on the pouch front, min(frontLoopLength, frontFaceHeight). */
  frontLoop: number;
  /** Velcro front: how much longer the front loop is than its hook, max(0, frontLoop - frontHookLength): the lid travel the front closure follows. */
  frontFollow: number;
  /** Cord closure: how far below the mouth the cord is bartacked, min(reach + 1.5", frontFaceHeight - 1/2"); reach + 1.5" without a face height. */
  cordAnchor: number;
  /** Cord closure: cordAnchor - reach, how far the anchor sits below where the lid tip lands. */
  cordDrop: number;
}

/** Anchor heights on the lid piece (mm, y = 0 at the root end) for a caller that draws the lid in 3D. */
export interface RemovableLidAnchors {
  /** hem + rootHook: the 90 degree bend. */
  bendY: number;
  /** hem + rootHook / 2: the middle of the root hook strip. */
  rootHookCentreY: number;
  /** Velcro front: the middle of the front hook strip, above the pull channel. */
  frontHookCentreY?: number;
  /** Cord front: the cord tab, cutH - hem - 12. */
  tipY?: number;
  /** x of the centre of each column on the lid (and on a back with the same hem). */
  columnCentresX: number[];
  /** How far below the cell-top line the bend lands at the nominal position (the nominal rise). */
  bendBelowCellTop: number;
}

/** One BOM row of the lid, for a generator to map into its own BOM types. Sizes in mm. */
export interface RemovableLidBomRow {
  kind: 'material' | 'hardware';
  id: string;
  name: string;
  type: 'velcro-hook' | 'velcro-loop' | 'cord' | 'webbing' | 'cord-lock';
  cutWidthMm?: number;
  cutLengthMm?: number;
  /** The number of columns for front pieces (patch, field, tab or cord); 1 for the continuous root strip and field. */
  quantity: number;
  cutTag?: 'cut-to-net' | 'mock-derived';
  notes: string;
}

export interface RemovableLidResult {
  pieces: Piece[];
  steps: Step[];
  warnings: string[];
  geometry: RemovableLidGeometry;
  bom: RemovableLidBomRow[];
}

/** A cord front has no pull channel: the cord loop hooks over a stub on the tip, so nothing under the tab may close it in. */
function effective(p: RemovableLidParams): RemovableLidParams {
  return p.frontClosure === 'bungee' && p.pullChannelDepth !== 0 ? { ...p, pullChannelDepth: 0 } : p;
}

export function removableLidGeometry(params: RemovableLidParams): RemovableLidGeometry {
  const p = effective(params);
  const frontHook = p.frontHookLength ?? DEFAULT_LID_FRONT_HOOK_MM;
  const wantedLoop = p.frontLoopLength ?? frontHook + p.rootTravel;
  const frontLoop = p.frontFaceHeight === undefined ? wantedLoop : Math.min(wantedLoop, p.frontFaceHeight);
  const backRise = p.rootHook + p.rootTravel;
  const over = p.depth + p.down + p.reach + p.pullChannelDepth;
  const lidLength = p.rootHook + over;
  const cordAnchor = p.frontFaceHeight === undefined
    ? p.reach + CORD_BELOW_TIP_MM
    : Math.min(p.reach + CORD_BELOW_TIP_MM, p.frontFaceHeight - CORD_ABOVE_BOTTOM_MM);
  return {
    backRise,
    loopField: backRise,
    over,
    lidLength,
    cutW: p.finishedWidth + 2 * p.hem,
    cutH: lidLength + 2 * p.hem,
    rootWidth: p.finishedWidth,
    frontPatchWidth: Math.max(0, Math.min(frontHook, p.columnPitch - PATCH_CLEARANCE_MM)),
    travelUp: Math.max(0, p.rootTravel - p.nominalRise),
    travelDown: Math.min(p.nominalRise, p.rootTravel),
    proud: p.nominalRise > p.rootTravel + 1e-9,
    frontLoop,
    frontFollow: Math.max(0, frontLoop - frontHook),
    cordAnchor,
    cordDrop: Math.max(0, cordAnchor - p.reach),
  };
}

/** Anchor heights on the lid piece, shared with the 3D check so it never recomputes the lid layout. */
export function removableLidAnchors(params: RemovableLidParams): RemovableLidAnchors {
  const p = effective(params);
  const g = removableLidGeometry(p);
  const frontHook = p.frontHookLength ?? DEFAULT_LID_FRONT_HOOK_MM;
  const anchors: RemovableLidAnchors = {
    bendY: p.hem + p.rootHook,
    rootHookCentreY: p.hem + p.rootHook / 2,
    columnCentresX: Array.from({ length: p.columns }, (_, i) => p.hem + (i + 0.5) * p.columnPitch),
    bendBelowCellTop: p.nominalRise,
  };
  if (p.frontClosure === 'bungee') anchors.tipY = g.cutH - p.hem - CORD_TAB_Y_MM;
  else anchors.frontHookCentreY = g.cutH - p.hem - p.pullChannelDepth - frontHook / 2;
  return anchors;
}

/** Inches for text: two decimals, trailing zeros dropped, with the inch mark. */
function inTxt(mm: number): string {
  return `${fmtIn(mm)}"`;
}

function markOutline(eid: () => EdgeId, id: string, x0: number, x1: number, y0: number, y1: number, label?: string): Path {
  const e = (sx: number, sy: number, ex: number, ey: number): Edge =>
    ({ kind: 'straight', id: eid(), role: 'notch', start: { x: sx, y: sy }, end: { x: ex, y: ey } });
  return {
    id,
    closed: true,
    label,
    edges: [e(x0, y0, x1, y0), e(x1, y0, x1, y1), e(x1, y1, x0, y1), e(x0, y1, x0, y0)],
  };
}

function buildLidPiece(p: RemovableLidParams, g: RemovableLidGeometry): Piece {
  const velcro = p.frontClosure === 'velcro';
  const frontHook = p.frontHookLength ?? DEFAULT_LID_FRONT_HOOK_MM;
  const eid = makeEdgeIdGen(LID_PIECE_ID);
  const { cutW: w, cutH: h } = g;
  const { path: outline, ids } = rectCut(eid, w, h);
  const hemLabel = `${fmtIn(p.hem)}" hem: mark at ${fmtIn(2 * p.hem)}", fold raw edge to the mark`;
  const resolved = resolveHem({ depth: p.hem });
  const hem = resolved.ok ? resolved.value : null;
  const paths: Path[] = [
    outline,
    hemFold(eid, hem, [{ x: 0, y: p.hem }, { x: w, y: p.hem }], { x: 0, y: -1 }, 'hem-top', hemLabel),
    hemFold(eid, hem, [{ x: 0, y: h - p.hem }, { x: w, y: h - p.hem }], { x: 0, y: 1 }, 'hem-bottom'),
    hemFold(eid, hem, [{ x: p.hem, y: 0 }, { x: p.hem, y: h }], { x: -1, y: 0 }, 'hem-left'),
    hemFold(eid, hem, [{ x: w - p.hem, y: 0 }, { x: w - p.hem, y: h }], { x: 1, y: 0 }, 'hem-right'),
  ];

  // y = 0 is the root end: the root section (hook height) lies up the back wall, the bend is above it.
  const yBend = p.hem + p.rootHook;
  const yFront = yBend + p.depth;
  paths.push(line(eid, 'fold', 'lid-fold', 0, yBend, w, yBend,
    'Lid root bend (90°): the root above lies up the back wall'));
  // The root bend turns the lid forward from a root that lies up the wall, so this crease has to turn the other
  // way to come down the face: the fold engine reads the sign from the label.
  paths.push(line(eid, 'fold', 'lid-crease-front', 0, yFront, w, yFront, 'Lid crease down the face (-90°): folds the other way from the root bend'));
  const yChannel = h - p.hem - p.pullChannelDepth;
  if (p.pullChannelDepth > 0) {
    paths.push(line(eid, 'fold', 'pull-channel-fold', 0, yChannel, w, yChannel,
      `Pull channel: fold the ${fmtIn(p.pullChannelDepth)}" tip back on itself (180°), sew the sides, leave the channel open for a finger`));
  }

  // ONE root hook strip on the UNDERSIDE of the root end, hem fold to hem fold; front hook strips under the tip, one per column.
  paths.push(markOutline(eid, LID_ROOT_HOOK_MARK_ID, p.hem, p.hem + g.rootWidth, p.hem, p.hem + p.rootHook, 'Hook strip, underside'));
  if (velcro) {
    for (let k = 1; k <= p.columns; k++) {
      const xc = p.hem + (k - 0.5) * p.columnPitch;
      paths.push(markOutline(eid, `${LID_FRONT_HOOK_MARK_ID}-${k}`, xc - g.frontPatchWidth / 2, xc + g.frontPatchWidth / 2, yChannel - frontHook, yChannel,
        k === 1 ? 'Front hook, underside' : undefined));
    }
  }

  const seamAllowances: Record<EdgeId, number> = {};
  for (const id of ids) seamAllowances[id] = 0;

  return {
    id: LID_PIECE_ID,
    name: 'Removable lid',
    mirror: false,
    quantity: 1,
    paths,
    seamAllowances,
    annotations: [
      { kind: 'grain', label: 'grain', point: { x: w / 2, y: h / 2 }, angle: 90 },
      {
        kind: 'label',
        label: `Removable lid: cut ${dim(w)} × ${dim(h)}; root ${fmtIn(p.rootHook)}" up the back, travel ${fmtIn(p.rootTravel)}"; one lid across all cells`,
        point: { x: w / 2, y: h / 2 },
      },
    ],
  };
}

const DEFAULT_FRONT_NAME = 'the pouch front';
const DEFAULT_TOP_LINE_NAME = 'top line of the pockets';

/** BOM rows of the lid: root hook and root loop (one continuous strip and field), then the front hook and loop or the cord, tab and cord lock (one per column each). */
export function removableLidBom(params: RemovableLidParams): RemovableLidBomRow[] {
  const p = effective(params);
  const g = removableLidGeometry(p);
  const n = p.columns;
  const frontName = p.frontName ?? DEFAULT_FRONT_NAME;
  const topLineName = p.topLineName ?? DEFAULT_TOP_LINE_NAME;
  const rows: RemovableLidBomRow[] = [
    {
      kind: 'material', id: LID_ROOT_HOOK_ID, name: 'Hook strip (lid root)', type: 'velcro-hook',
      cutWidthMm: g.rootWidth, cutLengthMm: p.rootHook, quantity: 1, cutTag: 'cut-to-net',
      notes: 'On the underside of the lid root end, one continuous strip across the lid root; it faces the raised back wall and lands on the root loop field.',
    },
    {
      kind: 'material', id: LID_ROOT_LOOP_ID, name: 'Loop field (raised back, above the cells)', type: 'velcro-loop',
      cutWidthMm: g.rootWidth, cutLengthMm: g.loopField, quantity: 1, cutTag: 'cut-to-net',
      notes: `Loop field = hook strip + travel, one continuous field across the raised back, on its inside, from the ${topLineName} up. The hook on the underside of the lid root rides on it.`,
    },
  ];
  if (p.frontClosure === 'bungee') {
    rows.push(
      {
        kind: 'material', id: BOM_CORD_ID, name: 'Shock cord, 1/8" (3 mm), lid', type: 'cord',
        cutLengthMm: p.bungeeLength ?? DEFAULT_LID_BUNGEE_LENGTH_MM, quantity: n, cutTag: 'mock-derived',
        notes: `One cord per column, both ends bartacked side by side on ${frontName}, ${inTxt(g.cordAnchor)} below the mouth, to make a loop that stretches over the lid tab stub. Hand-cut; lace a mock first.`,
      },
      {
        kind: 'material', id: BOM_TAB_ID, name: '1" webbing (lid cord tabs)', type: 'webbing',
        cutWidthMm: IN, cutLengthMm: p.pullTabLength ?? DEFAULT_LID_PULL_TAB_MM, quantity: n, cutTag: 'mock-derived',
        notes: 'One tab per column, folded in half over the lid tip and bartacked close to the edge, so a stub stands proud of the tip.',
      },
      {
        kind: 'hardware', id: BOM_CORD_LOCK_ID, name: 'Cord lock (lid)', type: 'cord-lock', quantity: n,
        notes: 'One per column, threaded on the cord loop so it stays adjustable.',
      },
    );
  } else {
    rows.push(
      {
        kind: 'material', id: LID_FRONT_HOOK_ID, name: 'Hook patch (lid tip)', type: 'velcro-hook',
        cutWidthMm: g.frontPatchWidth, cutLengthMm: p.frontHookLength ?? DEFAULT_LID_FRONT_HOOK_MM, quantity: n, cutTag: 'cut-to-net',
        notes: 'Underside of the lid tip, one per column; sewn before the pull channel is folded.',
      },
      {
        kind: 'material', id: LID_FRONT_LOOP_ID, name: 'Loop field (pouch front)', type: 'velcro-loop',
        cutWidthMm: g.frontPatchWidth, cutLengthMm: g.frontLoop, quantity: n, cutTag: 'cut-to-net',
        notes: `Loop field on ${frontName}, top edge at the mouth, one per column; longer than its hook by the travel it can follow, because the lid tip moves with the root.`,
      },
    );
  }
  return rows;
}

export function buildRemovableLid(params: RemovableLidParams): RemovableLidResult {
  const p = effective(params);
  const g = removableLidGeometry(p);
  const n = p.columns;
  const bungee = p.frontClosure === 'bungee';
  const contents = p.contents ?? 'contents';
  const frontHook = p.frontHookLength ?? DEFAULT_LID_FRONT_HOOK_MM;
  const frontLoop = g.frontLoop;
  const bungeeLength = p.bungeeLength ?? DEFAULT_LID_BUNGEE_LENGTH_MM;
  const tabLength = p.pullTabLength ?? DEFAULT_LID_PULL_TAB_MM;
  const warnings: string[] = [];

  const pieces: Piece[] = [
    buildLidPiece(p, g),
    strip(LID_ROOT_HOOK_ID, 'Lid root hook strip', g.rootWidth, p.rootHook, 1, 'velcro-hook',
      `One continuous hook strip across the underside of the lid root, ${fmtIn(g.rootWidth)}" × ${fmtIn(p.rootHook)}"`),
    strip(LID_ROOT_LOOP_ID, 'Lid root loop field (raised back, above the cells)', g.rootWidth, g.loopField, 1, 'velcro-loop',
      `One continuous loop field across the inside of the raised back, ${fmtIn(g.rootWidth)}" × ${fmtIn(g.loopField)}": the hook strip plus ${fmtIn(p.rootTravel)}" of travel`),
  ];
  if (bungee) {
    pieces.push(
      strip(LID_BUNGEE_ID, 'Lid shock cord', CORD_WIDTH_MM, bungeeLength, n, 'elastic-4',
        `One cord per column, ${inTxt(bungeeLength)} long, both ends bartacked on the pouch front to make a loop over the lid tab stub`),
      strip(LID_BUNGEE_TAB_ID, 'Lid cord tab (1" webbing)', IN, tabLength, n, 'webbing-25',
        `Webbing tab folded in half over the lid tip, ${inTxt(tabLength)} long, one per column`),
    );
  } else {
    pieces.push(
      strip(LID_FRONT_HOOK_ID, 'Lid front hook (under the lid tip)', g.frontPatchWidth, frontHook, n, 'velcro-hook',
        `Hook strip under the lid tip, ${n} × ${fmtIn(g.frontPatchWidth)}" × ${fmtIn(frontHook)}", one per column`),
      strip(LID_FRONT_LOOP_ID, 'Lid front loop field (pouch front)', g.frontPatchWidth, frontLoop, n, 'velcro-loop',
        `Loop field on the pouch front where the lid tip lands, ${n} × ${fmtIn(g.frontPatchWidth)}" × ${fmtIn(frontLoop)}", one per column`),
    );
  }

  if (!bungee && g.frontPatchWidth < MIN_PATCH_MM) {
    warnings.push(`The pouch is too small for a removable lid: the front hook patch would be only ${inTxt(g.frontPatchWidth)} wide, at least 1/2" needed.`);
  }
  const channelTxt = p.pullChannelDepth > 0 ? ` + ${inTxt(p.pullChannelDepth)} pull channel` : '';
  const narrowed = !bungee && g.frontPatchWidth < frontHook - 1e-9
    ? `, and the front patch is narrowed to ${inTxt(g.frontPatchWidth)} to clear the column`
    : '';
  warnings.push(
    `[mock-derived] Removable lid: the lid length ` +
    `(${inTxt(p.rootHook)} root + ${inTxt(p.depth)} across + ${inTxt(p.down)} down + ${inTxt(p.reach)} reach${channelTxt}) ` +
    `is arithmetic, not from a sewn sample${narrowed}. Mock the lid over loaded ${contents}s before cutting.`,
  );
  if (p.rootHook < MIN_ROOT_HOOK_MM - 1e-9) {
    warnings.push(`Root hook strip ${inTxt(p.rootHook)} is under the 3" of purchase SOE keeps at every lid position (rigs/308-compatibility-synthesis.md).`);
  }
  if (g.proud) {
    warnings.push(
      `The ${contents} stands ${inTxt(p.nominalRise)} above the cell tops, more than the ${inTxt(p.rootTravel)} of lid travel: ` +
      `the lid root overhangs the top of the back by ${inTxt(p.nominalRise - p.rootTravel)}. Raise the travel or the coverage.`,
    );
  }
  if (!bungee && g.frontFollow < p.rootTravel - 1e-9) {
    const face = p.frontFaceHeight === undefined ? '' : ` (the pouch front is ${inTxt(p.frontFaceHeight)} tall)`;
    warnings.push(
      `Front loop field is ${inTxt(g.frontLoop)}${face}: the front closure follows only ${inTxt(g.frontFollow)} of the lid's ${inTxt(p.rootTravel)} of travel. ` +
      'A taller pouch (more coverage) follows more.',
    );
  }
  if (!bungee) {
    const topGrip = p.reach - g.travelUp;
    if (topGrip < MIN_TOP_GRIP_MM - 1e-9) {
      warnings.push(
        `At the top of its travel the lid tip reaches only ${inTxt(Math.max(0, topGrip))} below the mouth, so the front hook barely lands on its loop: ` +
        'lengthen the closure reach or shorten the travel.',
      );
    }
  }
  if (bungee) {
    warnings.push(
      `[mock-derived] Lid shock cord closure (one ${inTxt(bungeeLength)} cord loop per column on the pouch front, hooked over a ${inTxt(tabLength)} webbing stub on the lid tip, anchored ${inTxt(CORD_BELOW_TIP_MM)} below the lid tip) is not in any source: lace a mock and cut to fit.`,
    );
    if (g.cordDrop < CORD_MIN_DROP_MM - 1e-9) {
      const face = p.frontFaceHeight === undefined ? '' : ` on a ${inTxt(p.frontFaceHeight)} pouch front`;
      warnings.push(
        `The cord anchor is only ${inTxt(g.cordDrop)} below the lid tip (${inTxt(g.cordAnchor)} below the mouth${face}): shorten the closure reach so the loop can pull the lid down.`,
      );
    }
  }

  const channel = p.pullChannelDepth > 0
    ? ` Fold the tip back ${inTxt(p.pullChannelDepth)} onto the TOP face and stitch across to make the pull channel (folded under, it would cover the front hook).`
    : '';
  const frontName = p.frontName ?? DEFAULT_FRONT_NAME;
  const topLineName = p.topLineName ?? DEFAULT_TOP_LINE_NAME;
  const steps: Step[] = [
    {
      id: LID_STEP_ROOT_LOOP,
      title: 'Sew the lid loop field on the raised back',
      body:
        `Sew the ${inTxt(g.rootWidth)} × ${inTxt(g.loopField)} loop field across the inside of the raised back, hem fold to hem fold, ` +
        `from the ${topLineName} ${inTxt(g.loopField)} up. ` +
        `It sits above the ${contents} pockets; sew it while the back is still flat.`,
      dependsOn: [],
      refsPieces: [LID_ROOT_LOOP_ID],
      group: 'Closure',
    },
    {
      id: LID_STEP_MAKE,
      title: 'Cut and make the removable lid',
      body:
        `Cut the lid ${dim(g.cutW)} × ${dim(g.cutH)}: the cut size already has the ${inTxt(p.hem)} hems in. ` +
        `Hem it on all four sides, then sew the ${inTxt(g.rootWidth)} × ${inTxt(p.rootHook)} hook strip across the UNDERSIDE of the root end ` +
        `at the mark: that face lies against the raised back, not the ${contents}. ` +
        (bungee
          ? 'Fold one 1" webbing tab per column in half over the lid tip and bartack it close to the edge, so a stub stands proud of the tip.'
          : `Sew one front hook strip per column under the lid tip at its marks.${channel}`),
      dependsOn: [],
      refsPieces: [LID_PIECE_ID, LID_ROOT_HOOK_ID, bungee ? LID_BUNGEE_TAB_ID : LID_FRONT_HOOK_ID],
      group: 'Closure',
    },
    {
      id: LID_STEP_FRONT,
      title: bungee ? 'Anchor the lid cords on the pouch front' : 'Sew the lid loop fields on the pouch front',
      body: bungee
        ? `Bartack both ends of one cord per column side by side on ${frontName}, on the column centre ${inTxt(g.cordAnchor)} below the mouth, ${inTxt(g.cordDrop)} below where the lid tip lands, so the cord makes a loop. ` +
          'Thread the cord lock onto the loop before the second bartack.'
        : `Sew one ${inTxt(g.frontPatchWidth)} × ${inTxt(g.frontLoop)} loop field per column on ${frontName}, centred on the column, its top edge at the mouth.`,
      dependsOn: [],
      refsPieces: [bungee ? LID_BUNGEE_ID : LID_FRONT_LOOP_ID],
      group: 'Closure',
    },
    {
      id: LID_STEP_FIT,
      title: 'Fit the removable lid',
      body:
        `Lay the lid's root up the raised back, hook to loop, with the bend at the top of the ${contents}; bring the lid over the top and close the front. ` +
        `It slides ${inTxt(g.travelUp)} up and ${inTxt(g.travelDown)} down from there on the ${inTxt(g.loopField)} field.` +
        (bungee
          ? ' To close, stretch each cord loop up over its tab stub and snug the lock; to open, pull the loop off the stub.'
          : ` The lid tip moves with the root, so the front loop field is longer than its hook by the travel it can follow (${inTxt(g.frontFollow)}).`),
      dependsOn: [],
      refsPieces: [LID_PIECE_ID],
      group: 'Closure',
    },
  ];

  return { pieces, steps, warnings, geometry: g, bom: removableLidBom(p) };
}
