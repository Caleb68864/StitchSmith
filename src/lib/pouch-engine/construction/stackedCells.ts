/**
 * Stacked cells: the pieces and seam stacks of a column of two-deep (or one
 * deep) cells, drawn here once for the micro rig's `stacked_cells` pocket set
 * and the Mag Pouch's two-deep card. Vault source:
 * `rigs/stacked-mag-cell-geometry.md`. Convention B: cut sizes with hems baked
 * in, every cut edge an explicit `seamAllowances` entry of 0, hem folds are
 * `fold`-role edges and sew lines are `stitch`-role edges.
 */
import type { Piece } from '../../pattern-engine/graph/Piece.js';
import type { Path } from '../../pattern-engine/graph/Path.js';
import type { Edge, EdgeId } from '../../pattern-engine/graph/Edge.js';
import { makeEdgeIdGen } from '../../pattern-engine/graph/Edge.js';
import type { SeamStack, StackLayer } from '../../pattern-engine/seams/stack.js';
import { resolveHem } from '../../pattern-engine/primitives/hem.js';
import { CRADLE_END_MM } from '../fit/stacked.js';
import { hemFold, rectCut, line, notchTick, dim, fmtIn } from './pleatedCard.js';

const IN = 25.4;

export const REAR_POUCH_ID = 'stack-rear-pouch';
export const FRONT_POUCH_ID = 'stack-front-pouch';
export const STACK_DIVIDER_ID = 'stack-divider';
export const STACK_BRIDGE_ID = 'stack-bridge';
export const STACK_CRADLE_ID = 'stack-cradle';
export const STACK_PULL_TAB_ID = 'stack-pull-tab';
export const STACK_BUNGEE_ID = 'stack-bungee';
export const STACK_CELL_VELCRO_ID = 'stack-cell-velcro';
export const STACK_BACK_ID = 'back';
export const CELL_VELCRO_MM = 2 * 25.4;
export const FRONT_POUCH_BOTTOM_HEM_MM = 1 * 25.4;
export const POUCH_END_HEM_MM = 0.5 * 25.4;
export const BRIDGE_WEBBING_MM = 1 * 25.4;


function seg(eid: () => EdgeId, role: Edge['role'], sx: number, sy: number, ex: number, ey: number): Edge {
  return { kind: 'straight', id: eid(), role, start: { x: sx, y: sy }, end: { x: ex, y: ey } };
}
function rect(eid: () => EdgeId, id: string, w: number, h: number): Path {
  return { id, closed: true, edges: [seg(eid, 'cut', 0, 0, w, 0), seg(eid, 'cut', w, 0, w, h), seg(eid, 'cut', w, h, 0, h), seg(eid, 'cut', 0, h, 0, 0)] };
}
function saRecord(path: Path, sa: number): Record<EdgeId, number> {
  const out: Record<EdgeId, number> = {};
  for (const e of path.edges) out[e.id] = sa;
  return out;
}
function strip(id: string, name: string, w: number, h: number, quantity: number, materialId: string, label: string): Piece {
  const eid = makeEdgeIdGen(id);
  const outline = rect(eid, `${id}-outline`, w, h);
  return { id, name, mirror: false, quantity, materialId, paths: [outline], seamAllowances: saRecord(outline, 0), annotations: [{ kind: 'label', label }] };
}

export interface StackedCellPieceParams {
  cellCount: number;
  cellsDeep: number;
  rearCellWidth: number;
  frontCellMark: number;
  wrapAllowance: number;
  pouchHeight: number;
  stackDepth: number;
  cradleWidth: number;
  cradleLength: number;
  cradleDrop: number;
  /** Split pull tabs (curved AK magazine) instead of plain ones. */
  splitPull: boolean;
  pullTabLength: number;
  pullTabCount: number;
  cordCount: number;
  /** Copies of the whole set (the rig's split front cuts two). Default 1. */
  sets?: number;
  /** Draw the bungee parts: bridge, pull tabs, cord and the pull-tab mark on the front pouch. Default true. */
  bungee?: boolean;
  /** Draw the cell loop Velcro strip and its placement lines on the rear pouch. Default true. */
  cellVelcro?: boolean;
  /** Where the front bungee cord anchors: through the face PALS bars (default) or on the bridge at the divider. */
  frontCordAnchor?: 'face-pals' | 'bridge';
}

/** Stacked cells: rear double pouch, front single pouches, divider, cradles, bridge, cords, pull tabs, cell Velcro. */
export function buildStackedCellPieces(p: StackedCellPieceParams): Piece[] {
  const q = p.sets ?? 1;
  const n = p.cellCount;
  const withBungee = p.bungee !== false;
  const withVelcro = p.cellVelcro !== false;
  const out: Piece[] = [];
  // Rear pouch: self-lined, folded at the mouth (clean folded edge at the top; edge tape at the bottom).
  const rw = n * p.rearCellWidth + 2 * POUCH_END_HEM_MM;
  const rh = 2 * p.pouchHeight;
  const rEid = makeEdgeIdGen(REAR_POUCH_ID);
  const rOutline = rect(rEid, `${REAR_POUCH_ID}-outline`, rw, rh);
  const rPaths: Path[] = [rOutline,
    { id: `${REAR_POUCH_ID}-mouth-fold`, closed: false, label: 'Mouth fold — fold in half; the clean folded edge is the top', edges: [seg(rEid, 'fold', 0, p.pouchHeight, rw, p.pouchHeight)] },
    { id: `${REAR_POUCH_ID}-hem-l`, closed: false, label: `${fmtIn(POUCH_END_HEM_MM)}" end hem`, edges: [seg(rEid, 'fold', POUCH_END_HEM_MM, 0, POUCH_END_HEM_MM, rh)] },
    { id: `${REAR_POUCH_ID}-hem-r`, closed: false, edges: [seg(rEid, 'fold', rw - POUCH_END_HEM_MM, 0, rw - POUCH_END_HEM_MM, rh)] },
  ];
  for (let k = 1; k < n; k++) {
    const x = POUCH_END_HEM_MM + k * p.rearCellWidth;
    rPaths.push({ id: `${REAR_POUCH_ID}-division-${k}`, closed: false, label: k === 1 ? `Rear cell division — ${fmtIn(p.rearCellWidth)}" pitch` : undefined, edges: [seg(rEid, 'stitch', x, 0, x, rh)] });
  }
  if (withVelcro) {
    for (let k = 0; k < n; k++) {
      const x0 = POUCH_END_HEM_MM + k * p.rearCellWidth;
      const vy0 = p.pouchHeight - p.pouchHeight * 0.85, vy1 = p.pouchHeight + p.pouchHeight * 0.85;
      rPaths.push({ id: `${REAR_POUCH_ID}-velcro-${k}`, closed: false, label: k === 0 ? `Cell loop Velcro ${fmtIn(CELL_VELCRO_MM)}" wide on both walls, stopping short of the cradle field` : undefined, edges: [seg(rEid, 'stitch', x0 + (p.rearCellWidth - CELL_VELCRO_MM) / 2, vy0, x0 + (p.rearCellWidth - CELL_VELCRO_MM) / 2, vy1), seg(rEid, 'stitch', x0 + (p.rearCellWidth + CELL_VELCRO_MM) / 2, vy0, x0 + (p.rearCellWidth + CELL_VELCRO_MM) / 2, vy1)] });
    }
  }
  out.push({ id: REAR_POUCH_ID, name: 'Rear pouch (self-lined, folded at the mouth)', mirror: false, quantity: q, materialId: 'cordura-500', paths: rPaths, seamAllowances: saRecord(rOutline, 0), annotations: [{ kind: 'label', label: `Rear pouch — cut ${fmtIn(rw)} × ${fmtIn(rh)}"; ${n} cell${n === 1 ? '' : 's'} at ${fmtIn(p.rearCellWidth)}"; folds to ${fmtIn(p.pouchHeight)}" tall`, point: { x: rw / 2, y: rh / 2 } }] });
  if (p.cellsDeep === 2) {
    // Front pouch, one per column: wider by the wrap allowance, cut 1" longer for a bottom hem.
    const fw = p.frontCellMark + 2 * POUCH_END_HEM_MM;
    const fh = 2 * p.pouchHeight + FRONT_POUCH_BOTTOM_HEM_MM;
    const fEid = makeEdgeIdGen(FRONT_POUCH_ID);
    const fOutline = rect(fEid, `${FRONT_POUCH_ID}-outline`, fw, fh);
    const fPaths: Path[] = [fOutline,
      { id: `${FRONT_POUCH_ID}-mouth-fold`, closed: false, label: 'Mouth fold', edges: [seg(fEid, 'fold', 0, p.pouchHeight + FRONT_POUCH_BOTTOM_HEM_MM / 2, fw, p.pouchHeight + FRONT_POUCH_BOTTOM_HEM_MM / 2)] },
      { id: `${FRONT_POUCH_ID}-hem-l`, closed: false, label: `${fmtIn(POUCH_END_HEM_MM)}" end hem`, edges: [seg(fEid, 'fold', POUCH_END_HEM_MM, 0, POUCH_END_HEM_MM, fh)] },
      { id: `${FRONT_POUCH_ID}-hem-r`, closed: false, edges: [seg(fEid, 'fold', fw - POUCH_END_HEM_MM, 0, fw - POUCH_END_HEM_MM, fh)] },
      { id: `${FRONT_POUCH_ID}-bottom-hem`, closed: false, label: `${fmtIn(FRONT_POUCH_BOTTOM_HEM_MM)}" bottom hem — cut long so the raw bottom is hemmed, not taped`, edges: [seg(fEid, 'fold', 0, fh - FRONT_POUCH_BOTTOM_HEM_MM, fw, fh - FRONT_POUCH_BOTTOM_HEM_MM)] },
    ];
    if (withBungee) {
      fPaths.push({ id: `${FRONT_POUCH_ID}-pull`, closed: false, label: `${p.splitPull ? 'Split' : 'Plain'} pull tab lands dead centre, before the face is sewn down`, edges: [seg(fEid, 'notch', fw / 2, p.pouchHeight * 0.6, fw / 2, p.pouchHeight * 0.9)] });
    }
    out.push({ id: FRONT_POUCH_ID, name: 'Front pouch (one per column, self-lined)', mirror: false, quantity: n * q, materialId: 'cordura-500', paths: fPaths, seamAllowances: saRecord(fOutline, 0), annotations: [{ kind: 'label', label: `Front pouch — cut ${fmtIn(fw)} × ${fmtIn(fh)}"; marks ${fmtIn(p.frontCellMark)}" on the face (rear cell + ${fmtIn(p.wrapAllowance)}" wrap)`, point: { x: fw / 2, y: fh / 2 } }] });
    out.push(strip(STACK_DIVIDER_ID, 'Centre divider (folded double)', n * p.rearCellWidth, 2 * p.pouchHeight, q, 'cordura-500', `Divider between the rear and front layers — ${fmtIn(n * p.rearCellWidth)} × ${fmtIn(2 * p.pouchHeight)}", folded`));
    if (withBungee) {
      out.push(strip(STACK_BRIDGE_ID, 'Webbing bridge between cells', n * p.rearCellWidth, BRIDGE_WEBBING_MM, q, 'webbing-25', 'Sewn between the two cells: the back bungee anchors here and runs between the mags and over the tops'));
    }
  }
  out.push(strip(STACK_CRADLE_ID, `Cradle webbing ${fmtIn(p.cradleWidth)}"`, p.cradleLength, p.cradleWidth, n * q, `webbing-${Math.round(p.cradleWidth)}`, `Cradle — ${fmtIn(p.cradleLength)}" per column: ${fmtIn(CRADLE_END_MM)}" hemmed over at the face, ${fmtIn(p.stackDepth)}" across the stack${p.cradleDrop > 0 ? ` + ${fmtIn(p.cradleDrop)}" drop` : ''}, ${fmtIn(CRADLE_END_MM)}" under the back Velcro; grommets set in it`));
  if (withBungee) {
    out.push(strip(STACK_PULL_TAB_ID, 'Bungee pull tab', p.pullTabLength, 1 * IN, p.pullTabCount * q, 'webbing-25', `${p.splitPull ? 'Split pull (curved AK mag)' : 'Plain pull'} — ${fmtIn(p.pullTabLength)}", one per magazine, dead centre of its cell`));
    out.push(strip(STACK_BUNGEE_ID, 'Bungee cord', 2 * (p.pouchHeight + p.stackDepth) + 6 * IN, 4, p.cordCount * q, 'elastic-4', `One cord per magazine (a bungee cut in half): ${p.frontCordAnchor === 'bridge' ? 'both cords anchor on the bridge at the divider' : 'front cord through the face PALS, back cord on the bridge'}, knotted below the cradle grommet`));
  }
  if (withVelcro) {
    out.push(strip(STACK_CELL_VELCRO_ID, 'Cell loop Velcro', CELL_VELCRO_MM, p.pouchHeight * 1.7, 2 * n * q, 'velcro-loop', 'Both interior walls of every rear cell; leading edge captured under the next seam, never raw toward the opening'));
  }
  return out;
}

// ─── Back panel for the standalone card ───────────────────────────────────────

export interface StackedBackParams {
  cellCount: number;
  rearCellWidth: number;
  pouchHeight: number;
  /** How far the finished back stands above the rear pouch mouth. */
  heightAbovePouch: number;
  /** Single-fold hem on all four edges. */
  backHem: number;
  /**
   * A lid over the stacked pair: the back continued upward (mm). `length` is the whole lid from the
   * finished top edge to its tip; `climb` is how far it climbs behind the standing magazines, `depth`
   * the stack depth it crosses. Absent or length 0: no lid.
   */
  lid?: { length: number; pullChannelDepth: number; climb: number; depth: number };
}
export interface StackedBackGeometry {
  finishedW: number;
  finishedH: number;
  cutW: number;
  cutH: number;
  /** x of the first cell's left sew line (the left hem fold). = backHem */
  x0: number;
  /** y of the rear pouch mouth. = backHem + heightAbovePouch */
  mouthY: number;
  /** y of the cell bottom (the bottom hem fold). = backHem + finishedH */
  bottomY: number;
  /** y of the lid fold on the back panel, or null without a lid. = backHem + lid length */
  lidFoldY: number | null;
}

export function stackedBackGeometry(p: StackedBackParams): StackedBackGeometry {
  const finishedW = p.cellCount * p.rearCellWidth;
  const finishedH = p.heightAbovePouch + p.pouchHeight;
  const lidLen = p.lid && p.lid.length > 0 ? p.lid.length : 0;
  return {
    finishedW,
    finishedH,
    cutW: finishedW + 2 * p.backHem,
    cutH: finishedH + 2 * p.backHem + lidLen,
    x0: p.backHem,
    mouthY: p.backHem + lidLen + p.heightAbovePouch,
    bottomY: p.backHem + lidLen + finishedH,
    lidFoldY: lidLen > 0 ? p.backHem + lidLen : null,
  };
}

export function buildStackedBackPanel(p: StackedBackParams): Piece {
  const g = stackedBackGeometry(p);
  const eid = makeEdgeIdGen(STACK_BACK_ID);
  const { cutW: w, cutH: h } = g;
  const lid = p.lid && p.lid.length > 0 ? p.lid : null;
  const { path: outline, ids } = rectCut(eid, w, h);
  const hemLabel = `${fmtIn(p.backHem)}" hem — mark at ${fmtIn(2 * p.backHem)}", fold raw edge to the mark`;
  const resolved = resolveHem({ depth: p.backHem });
  const hem = resolved.ok ? resolved.value : null;
  const paths: Path[] = [
    outline,
    hemFold(eid, hem, [{ x: 0, y: p.backHem }, { x: w, y: p.backHem }], { x: 0, y: -1 }, 'hem-top', hemLabel),
    hemFold(eid, hem, [{ x: 0, y: h - p.backHem }, { x: w, y: h - p.backHem }], { x: 0, y: 1 }, 'hem-bottom'),
    hemFold(eid, hem, [{ x: p.backHem, y: 0 }, { x: p.backHem, y: h }], { x: -1, y: 0 }, 'hem-left'),
    hemFold(eid, hem, [{ x: w - p.backHem, y: 0 }, { x: w - p.backHem, y: h }], { x: 1, y: 0 }, 'hem-right'),
    line(eid, 'notch', 'pouch-mouth', g.x0, g.mouthY, g.x0 + g.finishedW, g.mouthY,
      `Rear pouch mouth: ${fmtIn(p.heightAbovePouch)}" below the ${lid ? 'lid fold' : 'finished top'}. Placement line, do not sew across it`),
  ];
  if (lid && g.lidFoldY !== null) {
    const foldY = g.lidFoldY;
    const climb = lid.climb > 0.5 ? lid.climb : 0;
    // With no climb the back already reaches the magazine tops, so the lid fold is itself the corner.
    paths.push(line(eid, 'fold', 'lid-fold', 0, foldY, w, foldY,
      climb > 0 ? 'Lid fold (0°): the lid continues behind the magazines' : 'Lid crease over the top (90°)'));
    if (lid.pullChannelDepth > 0 && lid.pullChannelDepth < lid.length) {
      const yChannel = p.backHem + lid.pullChannelDepth;
      paths.push(line(eid, 'fold', 'pull-channel-fold', 0, yChannel, w, yChannel,
        `Pull channel: fold the ${fmtIn(lid.pullChannelDepth)}" tip back on itself (180°), sew the sides, leave the channel open for a finger`));
    }
    if (lid.climb + lid.depth < lid.length) {
      const yTop = foldY - climb;
      const yFront = yTop - lid.depth;
      if (climb > 0) paths.push(line(eid, 'fold', 'lid-crease-top', 0, yTop, w, yTop, 'Lid crease over the top (90°)'));
      paths.push(line(eid, 'fold', 'lid-crease-front', 0, yFront, w, yFront, 'Lid crease down the face (90°)'));
    }
  }
  for (let k = 1; k < p.cellCount; k++) {
    const x = g.x0 + k * p.rearCellWidth;
    paths.push(line(eid, 'stitch', `division-${k}`, x, g.mouthY, x, g.bottomY,
      k === 1 ? `Rear cell division: ${fmtIn(p.rearCellWidth)}" pitch` : undefined));
    paths.push(notchTick(eid, `division-notch-${k}`, x, h - p.backHem, p.backHem));
  }
  const seamAllowances: Record<EdgeId, number> = {};
  for (const id of ids) seamAllowances[id] = 0;
  return {
    id: STACK_BACK_ID,
    name: lid ? 'Back panel + lid (stacked cells)' : 'Back panel (stacked cells)',
    mirror: false,
    quantity: 1,
    paths,
    seamAllowances,
    annotations: [
      { kind: 'grain', label: 'grain', point: { x: w / 2, y: h / 2 }, angle: 90 },
      {
        kind: 'label',
        label: `Back: cut ${dim(w)} × ${dim(h)}; finished ${dim(g.finishedW)} × ${dim(g.finishedH)} (hems included); rear pouch mouth ${fmtIn(p.heightAbovePouch)}" below the ${lid ? 'lid fold' : 'top'}${lid ? `; lid ${fmtIn(lid.length)}"` : ''}`,
        point: { x: w / 2, y: h / 2 },
      },
    ],
  };
}

// ─── Seam stacks ──────────────────────────────────────────────────────────────

export interface StackedExtraLayers {
  /** Layers on the back at every seam that goes through it (PALS back row, mount strap). */
  atBack?: StackLayer[];
  /** Layers on the front pouch face (face PALS bar). */
  atFront?: StackLayer[];
  /** Layers at the cradle ends (mount strap tab). */
  atBottom?: StackLayer[];
}

export function stackedCardStacks(p: { cellCount: number; backHem: number }, extras: StackedExtraLayers = {}): SeamStack[] {
  const atBack = extras.atBack ?? [];
  const atFront = extras.atFront ?? [];
  const atBottom = extras.atBottom ?? [];
  const stacks: SeamStack[] = [];
  if (p.cellCount > 1) {
    stacks.push({ seam: 'each rear cell division', layers: [{ what: 'rear pouch (folded double)', count: 2 }, { what: 'back', count: 1 }, ...atBack] });
  }
  stacks.push(
    { seam: 'each front pouch side', layers: [{ what: 'front pouch with its end hem', count: 4 }, { what: 'divider (folded double)', count: 2 }, { what: 'rear pouch (folded double)', count: 2 }, { what: 'back', count: 1 }, ...atBack, ...atFront] },
    { seam: 'the outer sides', layers: [{ what: 'front pouch with its end hem', count: 4 }, { what: 'divider (folded double)', count: 2 }, { what: 'rear pouch with its end hem', count: 4 }, { what: 'back with its side hem', count: p.backHem > 0 ? 2 : 1 }] },
    { seam: 'the cradle ends', layers: [{ what: 'cradle webbing', count: 1 }, { what: 'rear pouch (folded double)', count: 2 }, { what: 'back with its bottom hem', count: p.backHem > 0 ? 2 : 1 }, ...atBottom] },
  );
  return stacks;
}
