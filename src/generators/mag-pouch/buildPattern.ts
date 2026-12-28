/**
 * Mag Pouch Generator — buildPattern
 *
 * Orchestrates the full pattern generation pipeline:
 *   resolveMagPouch() → toPouchSpec() → buildPouch() → components → BOM → steps
 *
 * Public exports:
 *   - `buildPattern(inputs)` — main entry point
 *   - `detectAkProfile(dims)` — AK-magazine dimension check (folded-T only)
 *   - `AK_WARNING_COPY`       — canonical warning string for tests / UI
 */

import { assignAssemblies } from '../../lib/pattern-engine/graph/Piece.js';
import type { Pattern } from '../../lib/pattern-engine/graph/Pattern.js';
import type { Piece } from '../../lib/pattern-engine/graph/Piece.js';
import type { Step } from '../../lib/pattern-engine/instructions/Step.js';
import { buildPouch } from '../../lib/pouch-engine/index.js';
import { buildAttachment, palsRowCount } from '../../lib/pouch-engine/components/attachment.js';
import { pleatedCardStacks } from '../../lib/pouch-engine/construction/pleatedCard.js';
import { layerBudget, layerBudgetMessage, type StackLayer } from '../../lib/pattern-engine/seams/stack.js';
import { toCardParams } from './toPouchSpec.js';
import { buildDrainage } from '../../lib/pouch-engine/components/drainage.js';
import { buildRetention } from '../../lib/pouch-engine/components/retention.js';
import { buildCradles } from '../../lib/pouch-engine/components/cradle.js';
import { buildFacePals } from '../../lib/pouch-engine/components/facePals.js';
import {
  buildRemovableLid, LID_STEP_ROOT_LOOP, LID_STEP_MAKE, LID_STEP_FRONT, LID_STEP_FIT,
} from '../../lib/pouch-engine/components/removableLid.js';
import {
  PC_STEP_CUT,
  PC_STEP_HEM_BACK,
  PC_STEP_INTERIOR,
  PC_STEP_JOIN_BOTTOM,
  PC_STEP_JOIN_SIDES,
  PC_STEP_BOTTOM,
  PC_STEP_LID,
} from '../../lib/pouch-engine/construction/pleatedCard.js';
import type {
  MagPouchInputs,
  MagPouchBuildResult,
  MagPouchDerived,
} from './types.js';
import { toPouchSpec } from './toPouchSpec.js';
import { resolveMagPouch, inToMm, hasRemovableLid, toRemovableLidParams, type ResolvedMagPouch } from './resolve.js';
import {
  buildFoldedTSteps,
  buildCardLidClosureStep,
  buildBatchNoteStep,
  MAG_STEP_ASSEMBLE,
  MAG_STEP_FINISH,
  inTxt,
} from './steps.js';
import { buildBom, cutPiecesFromPattern } from './bom.js';
import {
  AK_THRESHOLD_HEIGHT_IN,
  AK_THRESHOLD_THICKNESS_IN,
} from './unsupportedMagazines.js';
import { PALS_PITCH_IN, R308_CELL_SPAN_IN, DEFAULT_PULL_CHANNEL_DEPTH_IN, MIN_LID_PURCHASE_IN } from './defaults.js';
import { PLATFORM_LABELS } from './magazines.js';
import { buildStackedCard, stackedStacks, stackedWarnings } from './stackedCard.js';

// ─── AK profile detection ─────────────────────────────────────────────────────

/**
 * Canonical AK warning copy (folded-T construction only — the pleated card
 * takes AK magazines with the hemmed-face variant).
 *
 * Tests use substring match against this string via `AK_WARNING_COPY`.
 */
export const AK_WARNING_COPY =
  'AK-pattern magazine dimensions detected (height ≥ 8.5", thickness ≥ 1.05"). ' +
  'The folded-T body is optimized for straight AR-15 family magazines; a curved AK magazine ' +
  'may not seat correctly. Switch to the pleated-card construction (which hems the face for the AK lug) ' +
  'or verify fit with a physical mock-up before cutting final fabric.';

/**
 * Check whether a set of magazine dimensions (in inches) matches an AK-pattern
 * profile.  Returns the canonical warning string if the profile is matched, or
 * `undefined` otherwise.
 *
 * Matching rule:
 *   height ≥ AK_THRESHOLD_HEIGHT_IN  AND  thickness ≥ AK_THRESHOLD_THICKNESS_IN
 */
export function detectAkProfile(dims: {
  width: number;
  thickness: number;
  height: number;
}): string | undefined {
  if (
    dims.height >= AK_THRESHOLD_HEIGHT_IN &&
    dims.thickness >= AK_THRESHOLD_THICKNESS_IN
  ) {
    return AK_WARNING_COPY;
  }
  return undefined;
}

// ─── Warnings from the resolved dimensions ────────────────────────────────────

/** A removable lid with a shock-cord front has no front Velcro, so the warnings about that Velcro stay quiet. */
function frontVelcroLid(r: ResolvedMagPouch): boolean {
  return r.hasFlap && r.retention === 'flap_velcro' && !(r.lidStyle === 'removable' && r.lidFrontClosure === 'bungee');
}

/** `derived` keys a removable lid adds (none at all for a sewn lid, so its output is unchanged). */
function removableLidDerived(r: ResolvedMagPouch): Partial<MagPouchDerived> {
  if (!hasRemovableLid(r)) return {};
  return {
    lidStyle: 'removable',
    lidFrontClosure: r.lidFrontClosure,
    lidRootHookIn: r.lidRootHookIn,
    lidTravelIn: r.lidRootTravelIn,
    lidBackRiseIn: r.lidBackRiseIn,
  };
}

export function resolvedWarnings(r: ResolvedMagPouch): string[] {
  const w: string[] = [];

  const deadPerCell = r.cellSpanIn - r.nominalSpanIn;
  // A rifle mag pays ~0.2" of grid tax; that is the normal case and the derived
  // summary shows it. Only shout when the rounding is large (.308 → 4.5").
  if (r.isPalsMount && r.spanSnappedToGrid && (deadPerCell >= 0.45 || r.platform === 'rifle_308')) {
    w.push(
      `Cell span rounded up from ${inTxt(r.nominalSpanIn)} to ${inTxt(r.cellSpanIn)} so it lands on the 1.5" PALS grid (${inTxt(deadPerCell)} of grid tax per cell). ` +
        (r.platform === 'rifle_308'
          ? `A .308 cell wants ${inTxt(R308_CELL_SPAN_IN)}, which is off-grid: either accept three columns per cell or mount on a Velcro field / sewn placard and set cell_span to ${inTxt(R308_CELL_SPAN_IN)}.`
          : 'Mount on Velcro or sew the pouch to a placard if you want the cell closer to the magazine.'),
    );
  }

  if (r.isPalsMount && r.stacked && r.gridErrorIn > 0.01) {
    w.push(
      `Rear cell ${inTxt(r.cellSpanIn)} is off the ${inTxt(PALS_PITCH_IN)} PALS grid, as a two-deep cell always is (magazine depth plus ease, never snapped): ` +
        `the ${inTxt(r.cellSpanIn * r.cellCount)} back takes ${r.palsColumns} mount strap${r.palsColumns === 1 ? '' : 's'} and will not sit in spec spacing. ` +
        'Mount it on a Velcro panel or sew it to a placard if that matters.',
    );
  } else if (r.isPalsMount && r.gridErrorIn > 0.01) {
    w.push(
      `Cell span ${inTxt(r.cellSpanIn)} is not a multiple of the ${inTxt(PALS_PITCH_IN)} PALS pitch — the pouch will not mount up in spec spacing (a tested failure, not a style choice). ` +
        'Round the span to the grid or change the attachment to a Velcro panel.',
    );
  }

  if (!r.isPalsMount && r.cellSpanIn < r.magIn.width + 0.2) {
    w.push(
      `Cell span ${inTxt(r.cellSpanIn)} leaves under 0.2" of clearance on a ${inTxt(r.magIn.width)} magazine; the mag will bind. Add ease.`,
    );
  }

  if (r.hasFlap && r.pullChannelDepthIn > 0 && r.pullChannelDepthIn < DEFAULT_PULL_CHANNEL_DEPTH_IN) {
    w.push(`Pull channel ${inTxt(r.pullChannelDepthIn)} is under the 1.5" SOE marks for a gloved finger; the 1" sample was the one he called too small (rigs/subgun-lid-pull-channel.md).`);
  }
  // The vault's rule is about the hook strip itself: whatever the adjustment,
  // at least 3" of hook must be in contact (rigs/subgun-lid-pull-channel.md).
  if (frontVelcroLid(r) && r.hookLengthIn < MIN_LID_PURCHASE_IN) {
    w.push(`Hook strip ${inTxt(r.hookLengthIn)} is under the ${inTxt(MIN_LID_PURCHASE_IN)} of purchase SOE keeps at every lid position; a taller magazine leaves less of it in contact. Lengthen hook_length, and the loop field with it.`);
  }
  // A removable lid sizes its own front loop (hook + travel, cut to the pouch front) and warns about it in the component,
  // so the sewn 4" loop default is not read here.
  if (frontVelcroLid(r) && !hasRemovableLid(r) && r.loopLengthIn <= r.hookLengthIn) {
    w.push(`The loop field ${inTxt(r.loopLengthIn)} is no longer than the ${inTxt(r.hookLengthIn)} hook, so the lid has no adjustment. The loop is the parametric piece: make it longer than the hook by the travel you want.`);
  }
  if (r.hourglassInsetIn > 0) {
    w.push('Hourglass aesthetic is on: the side seams pinch in 1/4" per side. Purely cosmetic and it costs real labour — SOE dropped it from the 4-pack rifle card.');
  }

  if (r.retention === 'open_top_bungee') {
    w.push(
      `Bungee retention commits this pouch to ${PLATFORM_LABELS[r.platform]}: a .308 pull will not work on an M4 cell and an AK needs a channelled pull. ` +
        'For a caliber-flexible rig prefer a Velcro dot or Kydex wedge and keep the bungee kit swappable.',
    );
  }

  // One deep removable lid: the raised back stands behind the magazine, so say what that does to the grab side.
  if (!r.stacked && hasRemovableLid(r) && r.lidBackRiseIn - r.exposedHeightIn > 1e-9) {
    w.push(
      `The raised back stands ${inTxt(r.lidBackRiseIn - r.exposedHeightIn)} above the magazine top to carry the lid's loop field: ` +
        'the magazine is drawn from the front and sides, not from behind.',
    );
  }

  if (r.hasFlap && r.exposedHeightIn <= 0) {
    w.push('Coverage is 100% — the lid has nothing to wrap; lower the coverage so some magazine stands proud for the grab.');
  }

  if (r.construction === 'pleated_card' && !r.stacked && r.platform === 'ak' && !r.akFaceHem) {
    w.push('AK magazines drag their locking lug along the face interior; enable the AK face hem (+0.75") so the lug glides over clean fabric.');
  }

  if (r.construction === 'pleated_card' && !r.stacked && r.platform === 'rifle_308' && r.bottomStyle === 'pleat') {
    w.push('.308 magazines are heavy: SOE ships cradles, not pleats, on .308 rigs. A pleat also costs 1"–1.5" of ride height.');
  }

  if (r.construction === 'pleated_card') {
    // Only when a seam is over the forward-only threshold: under it there is nothing to act on.
    const b = layerBudget(cardStacks(r));
    if (b.forwardOnly.length > 0) w.push(layerBudgetMessage(b)!);
  }

  if (r.construction === 'folded_t' && r.cellDepthIn > r.cellSpanIn / 2) {
    // The engine also warns; this one names the fix.
    w.push('Cell depth exceeds half the cell span — the folded-T centre seam may not lie flat. Consider the pleated card.');
  }

  return w;
}

/**
 * The card's seam stacks with this build's components: the interior loop on
 * both cell walls, the PALS back row and mount strap under a PALS mount, the
 * face PALS bars across the divisions.
 */
export function cardStacks(r: ResolvedMagPouch) {
  if (r.stacked) return stackedStacks(r);
  const atDivision: StackLayer[] = [];
  const atBottom: StackLayer[] = [];
  if (r.interiorLoop) { atDivision.push({ what: 'interior loop (both walls)', count: 2 }); atBottom.push({ what: 'interior loop ends', count: 2 }); }
  if (r.isPalsMount) {
    atDivision.push({ what: 'PALS back row', count: 1 }, { what: 'mount strap', count: 1 });
    // The mount strap's tuck/snap tab folds back on itself at the bottom: two thicknesses of webbing.
    atBottom.push({ what: 'mount strap end (tab folded back)', count: 2 });
  }
  if (r.facePals) atDivision.push({ what: 'face PALS bar', count: 1 });
  return pleatedCardStacks(toCardParams(r), { atDivision, atBottom });
}

// ─── Main entry point ─────────────────────────────────────────────────────────

/**
 * Generate a complete mag-pouch pattern from validated `MagPouchInputs`.
 *
 * The caller is responsible for validating inputs with `validateInputs` before
 * calling this function.  Passing invalid inputs may throw or produce
 * nonsensical patterns.
 */
export function buildPattern(inputs: MagPouchInputs): MagPouchBuildResult {
  const warnings: string[] = [];
  const r = resolveMagPouch(inputs);
  const cells = r.cellCount;
  const cellHeightMm = inToMm(r.pouchHeightIn);
  const backWidthMm = inToMm(r.cellSpanIn * cells);

  // AK profile warning applies to the folded-T body only.
  if (r.construction === 'folded_t') {
    const akWarning = detectAkProfile(r.magIn);
    if (akWarning) warnings.push(akWarning);
  }
  warnings.push(...resolvedWarnings(r));
  if (r.stacked) {
    warnings.push(...stackedWarnings(r));
    const built = buildStackedCard(inputs, r);
    warnings.push(...built.warnings);
    const bom = buildBom(inputs, r, built.pattern, built.palsRows);
    assignAssemblies(built.pattern.pieces, [[/^pals-/, 'PALS'], [/.*/, 'Pouch']]);
    const derived: MagPouchDerived = {
      construction: r.construction,
      platform: r.platform,
      cellCount: cells,
      cellSpanIn: r.cellSpanIn,
      palsColumns: r.palsColumns,
      facePerCellIn: undefined,
      puckerPerSideIn: undefined,
      pouchHeightIn: r.pouchHeightIn,
      exposedHeightIn: r.exposedHeightIn,
      flapLengthIn: r.flapLengthIn,
      palsRows: built.palsRows,
      maxLayers: Math.max(8, layerBudget(stackedStacks(r)).max),
      caliberLocked: r.retention === 'open_top_bungee',
      cellsDeep: 2,
      rearCellWidthIn: r.stacked.rearCellWidth,
      frontCellMarkIn: r.stacked.frontCellMark,
      stackDepthIn: r.stacked.stackDepth,
      backHeightAbovePouchIn: r.backHeightAbovePouchIn,
      ...(r.lidStyle === 'removable' ? { backHeightMockDerived: !r.backHeightAbovePouchDefaulted && r.backHeightAbovePouchIn > r.lidBackRiseIn + 1e-9 } : {}),
      backHeightIn: r.backHeightIn,
      ...removableLidDerived(r),
    };
    return { pattern: built.pattern, warnings, bom, steps: built.steps, cutPieces: cutPiecesFromPattern(built.pattern, 0), derived };
  }

  // ── Build the construction ─────────────────────────────────────────────────
  const spec = toPouchSpec(inputs);
  const { pattern: basePattern, warnings: engineWarnings, steps: engineSteps } = buildPouch(spec);
  warnings.push(...engineWarnings);

  const pieces: Piece[] = [];
  const steps: Step[] = [];
  const isCard = r.construction === 'pleated_card';

  // ── Attachment (back rows + mount straps, or belt loop etc.) ───────────────
  // A removable lid's raised back carries the lid's pull: PALS rows and mount straps use the whole back (a sewn card's back is the card).
  const backHeightMm = hasRemovableLid(r) ? inToMm(r.backHeightIn) : cellHeightMm;
  const attach = buildAttachment({
    style: inputs.attachment,
    finishedHeight_mm: backHeightMm,
    finishedWidth_mm: backWidthMm,
    mountColumns: r.isPalsMount ? r.palsColumns : undefined,
  });
  warnings.push(...attach.warnings);
  const palsRows = r.isPalsMount ? palsRowCount(backHeightMm) : 0;

  // ── Retention (interior loop, hook/loop strips, dots) ─────────────────────
  // A removable lid brings its own front closure (pieces, BOM rows, steps): keep the interior loop, drop the hook and loop strips.
  const lid = hasRemovableLid(r) ? buildRemovableLid(toRemovableLidParams(r)) : null;
  const retention = buildRetention({
    style: lid ? 'none' : r.retention,
    hookLength_mm: inToMm(r.hookLengthIn),
    loopLength_mm: inToMm(r.loopLengthIn),
    cellCount: cells,
    cellHeight_mm: cellHeightMm,
    interiorLoop: r.interiorLoop,
    interiorDependsOn: isCard ? [PC_STEP_INTERIOR] : [],
    facePieceId: isCard ? 'face' : 'body',
  });
  warnings.push(...retention.warnings);
  if (lid) warnings.push(...lid.warnings);
  // One deep: the lid's front loop fields sit on the outside of the face, where the face PALS bars also run.
  if (lid && r.facePals && r.lidFrontClosure === 'velcro') {
    const g = lid.geometry;
    warnings.push(
      `The lid's front loop fields (${inTxt(g.frontPatchWidth / 25.4)} × ${inTxt(g.frontLoop / 25.4)} per cell) and the face PALS bars share the face: ` +
      'sew the bars first and the loop field over them, or turn the face bars off.',
    );
  }

  if (isCard) {
    // Engine steps come out in build order: cut → hems → mark → interior-ready → joins → bottom → lid.
    pieces.push(...basePattern.pieces);

    // Interior components go onto the face before any joining.
    const interiorStepIds: string[] = [];
    const interior: Step[] = [];

    const loopStep = retention.steps.find((s) => s.id === 'interior-loop-sew');
    if (loopStep) { interior.push(loopStep); interiorStepIds.push(loopStep.id); }

    if (r.bottomStyle === 'cradle') {
      const cradle = buildCradles({
        cellCount: cells,
        objectDepth_mm: inToMm(r.magIn.thickness),
        dependsOn: [PC_STEP_INTERIOR],
        facePieceId: 'face',
      });
      warnings.push(...cradle.warnings);
      pieces.push(...cradle.pieces);
      interior.push(...cradle.steps);
      interiorStepIds.push(...cradle.steps.map((s) => s.id));
    }

    let facePalsSewId: string | undefined;
    if (r.facePals) {
      const fp = buildFacePals({
        cellCount: cells,
        cellSpan_mm: inToMm(r.cellSpanIn),
        cellHeight_mm: cellHeightMm,
        dependsOn: [PC_STEP_INTERIOR],
        facePieceId: 'face',
      });
      warnings.push(...fp.warnings);
      pieces.push(...fp.pieces);
      interior.push(...fp.steps);
      interiorStepIds.push(...fp.steps.map((s) => s.id));
      facePalsSewId = fp.steps.find((s) => s.id === 'face-pals-sew')?.id;
    }

    // The lid's loop fields go on the inside of the raised back, above the cells (clear of the interior loop strips),
    // and its front closure on the face, both before the face is joined to the back.
    const lidSteps = lid ? lid.steps : [];
    const lidStep = (id: string) => lidSteps.find((s) => s.id === id);
    const lidRootStep = lidStep(LID_STEP_ROOT_LOOP);
    if (lidRootStep) {
      lidRootStep.dependsOn = [PC_STEP_HEM_BACK];
      interior.push(lidRootStep);
      interiorStepIds.push(lidRootStep.id);
    }
    const lidFrontStep = lidStep(LID_STEP_FRONT);
    if (lidFrontStep) {
      // The loop field goes over the face PALS bars where both are on the face, so the bars are sewn first.
      lidFrontStep.dependsOn = [PC_STEP_INTERIOR, ...(facePalsSewId ? [facePalsSewId] : [])];
      interior.push(lidFrontStep);
      interiorStepIds.push(lidFrontStep.id);
    }

    // Back rows go on the hemmed back, before joining; mount straps after.
    const backRowStep = attach.steps.find((s) => s.id === 'pals-back-rows');
    const attachAfter = attach.steps.filter((s) => s.id !== 'pals-back-rows');
    if (backRowStep) {
      backRowStep.dependsOn = [PC_STEP_HEM_BACK];
      interiorStepIds.push(backRowStep.id);
    }
    for (const s of attachAfter) s.dependsOn = [PC_STEP_JOIN_SIDES];

    // Splice: engine steps up to and including interior-ready, then interior work, then the joins.
    const idxInterior = engineSteps.findIndex((s) => s.id === PC_STEP_INTERIOR);
    const before = engineSteps.slice(0, idxInterior + 1);
    const after = engineSteps.slice(idxInterior + 1);
    const joinBottom = after.find((s) => s.id === PC_STEP_JOIN_BOTTOM);
    if (joinBottom) joinBottom.dependsOn = [...joinBottom.dependsOn, ...interiorStepIds];

    steps.push(...before);
    if (backRowStep) steps.push(backRowStep);
    steps.push(...interior);
    steps.push(...after);

    // Retention that happens after assembly (dot / wedge / bungee / lid closure).
    const postRetention = retention.steps.filter((s) => s.id !== 'interior-loop-sew');
    for (const s of postRetention) s.dependsOn = [PC_STEP_BOTTOM];
    steps.push(...postRetention);
    // A removable lid: cut and made from the cut fabric, fitted once the pouch is closed. Its loop fields and front
    // closure are already in the interior steps above, so it has no lid-closure step of its own.
    const lidMake = lidStep(LID_STEP_MAKE);
    const lidFit = lidStep(LID_STEP_FIT);
    if (lidMake && lidFit) {
      lidMake.dependsOn = [PC_STEP_CUT];
      lidFit.dependsOn = [lidMake.id, LID_STEP_ROOT_LOOP, LID_STEP_FRONT, PC_STEP_BOTTOM];
      steps.push(lidMake, lidFit);
    } else {
      const lidClosure = buildCardLidClosureStep(r, [after.some((s) => s.id === PC_STEP_LID) ? PC_STEP_LID : PC_STEP_BOTTOM]);
      if (lidClosure) steps.push(lidClosure);
    }
    steps.push(...attachAfter);
    pieces.push(...retention.pieces, ...(lid ? lid.pieces : []), ...attach.pieces);
    steps.push(buildBatchNoteStep(r, [steps[steps.length - 1]?.id ?? PC_STEP_BOTTOM]));
  } else {
    // ── Folded-T ─────────────────────────────────────────────────────────────
    const bodyPiece: Piece = basePattern.pieces[0] ?? {
      id: 'body', name: 'Body', mirror: false, quantity: 1, paths: [], annotations: [],
    };
    const drainage = buildDrainage({
      style: inputs.drainage,
      bodyPiece,
      grommetSize: (inputs.grommet_size as '#0' | '#00' | undefined) ?? '#0',
      exposed_percentage: r.coverage,
    });
    warnings.push(...drainage.warnings);

    const beforeAssembly = [
      ...drainage.steps.map((s) => s.id),
      ...retention.steps.filter((s) => s.id === 'interior-loop-sew').map((s) => s.id),
    ];
    const core = buildFoldedTSteps({
      r,
      seamAllowanceMm: spec.seamAllowance,
      bodyPieceId: bodyPiece.id,
      beforeAssembly,
    });

    for (const s of attach.steps) s.dependsOn = [MAG_STEP_ASSEMBLE];
    const loopStep = retention.steps.find((s) => s.id === 'interior-loop-sew');
    const postRetention = retention.steps.filter((s) => s.id !== 'interior-loop-sew');
    for (const s of postRetention) s.dependsOn = [MAG_STEP_ASSEMBLE];

    pieces.push(drainage.piecePatches, ...basePattern.pieces.slice(1), ...retention.pieces, ...attach.pieces);
    steps.push(
      core[0],
      ...drainage.steps,
      ...(loopStep ? [loopStep] : []),
      core[1],
      ...attach.steps,
      core[2],
      ...postRetention.filter((s) => s.id !== 'retention-bungee'),
      core[3],
      buildBatchNoteStep(r, [MAG_STEP_FINISH]),
    );
  }

  const pattern: Pattern = {
    ...basePattern,
    name: isCard
      ? `Mag card — ${cells} × ${PLATFORM_LABELS[r.platform]}`
      : `Mag pouch — ${PLATFORM_LABELS[r.platform]}`,
    pieces,
  };

  const defaultSaMm = isCard ? 0 : inToMm(r.seamAllowanceIn);
  const bom = buildBom(inputs, r, pattern, palsRows);
  assignAssemblies(pattern.pieces, [[/^pals-/, 'PALS'], [/.*/, 'Pouch']]);
  const cutPieces = cutPiecesFromPattern(pattern, defaultSaMm);

  const derived: MagPouchDerived = {
    construction: r.construction,
    platform: r.platform,
    cellCount: cells,
    cellSpanIn: r.cellSpanIn,
    palsColumns: r.palsColumns,
    facePerCellIn: isCard ? r.facePerCellIn : undefined,
    puckerPerSideIn: isCard ? r.puckerPerSideIn : undefined,
    pouchHeightIn: r.pouchHeightIn,
    exposedHeightIn: r.exposedHeightIn,
    flapLengthIn: r.flapLengthIn,
    palsRows,
    // The card's worst stack from the seam-stack model (was a fixed 14 / 8).
    maxLayers: isCard ? Math.max(8, layerBudget(cardStacks(r)).max) : 8,
    caliberLocked: r.retention === 'open_top_bungee',
    // Two-deep cards return from the stacked branch above (and set cellsDeep: 2).
    rearCellWidthIn: undefined,
    frontCellMarkIn: undefined,
    stackDepthIn: undefined,
    ...removableLidDerived(r),
  };

  return { pattern, warnings, bom, steps, cutPieces, derived };
}
