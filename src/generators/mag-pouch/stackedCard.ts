/**
 * Mag Pouch Generator: the two-deep (stacked) pleated card.
 *
 * A pleated card with `cells_deep: 2` has no pleated face. It is a hemmed back
 * panel, a self-lined rear pouch, a centre divider and one front pouch per
 * column, with cradles under each column (rigs/stacked-mag-cell-geometry.md).
 * Piece drawing comes from `pouch-engine/construction/stackedCells.ts`; this
 * module only sizes them from the resolved card and writes the steps.
 *
 * Convention B: cut sizes carry the hems, every cut edge has an explicit
 * `seamAllowances` entry of 0 (done by the engine pieces).
 */

import type { Pattern } from '../../lib/pattern-engine/graph/Pattern.js';
import type { Piece } from '../../lib/pattern-engine/graph/Piece.js';
import type { Step } from '../../lib/pattern-engine/instructions/Step.js';
import type { SeamStack } from '../../lib/pattern-engine/seams/stack.js';
import { buildAttachment, palsRowCount } from '../../lib/pouch-engine/components/attachment.js';
import { buildFacePals } from '../../lib/pouch-engine/components/facePals.js';
import { buildRetention } from '../../lib/pouch-engine/components/retention.js';
import { buildRemovableLid, removableLidGeometry, LID_STEP_ROOT_LOOP, LID_STEP_MAKE, LID_STEP_FRONT, LID_STEP_FIT } from '../../lib/pouch-engine/components/removableLid.js';
import {
  buildStackedBackPanel,
  buildStackedCellPieces,
  stackedBackGeometry,
  stackedCardStacks,
  FRONT_POUCH_ID,
  REAR_POUCH_ID,
  STACK_BACK_ID,
  STACK_BRIDGE_ID,
  STACK_CELL_VELCRO_ID,
  STACK_CRADLE_ID,
  STACK_DIVIDER_ID,
  STACK_PULL_TAB_ID,
  STACK_BUNGEE_ID,
  POUCH_END_HEM_MM,
  FRONT_POUCH_BOTTOM_HEM_MM,
} from '../../lib/pouch-engine/construction/stackedCells.js';
import type { MagPouchInputs } from './types.js';
import { inToMm, toStackedParams, hasRemovableLid, toRemovableLidParams, type ResolvedMagPouch } from './resolve.js';
import { buildBatchNoteStep } from './steps.js';
import { PLATFORM_LABELS } from './magazines.js';

export const SC_STEP_CUT = 'sc-cut';
export const SC_STEP_HEM_BACK = 'sc-hem-back';
export const SC_STEP_PREP = 'sc-pouch-prep';
export const SC_STEP_REAR = 'sc-rear-pouch';
export const SC_STEP_FRONT = 'sc-front-pouches';
export const SC_STEP_CRADLES = 'sc-cradles';
export const SC_STEP_LID = 'sc-lid';

const IN = 25.4;

/** Inches from mm for display: two decimals, trailing zeros dropped, with the inch mark. */
function inTxt(v: number): string {
  return `${Math.round(v * 100) / 100}"`;
}
const mmTxt = (mm: number): string => inTxt(mm / IN);

/** Seam stacks of the two-deep card with this build's components. */
export function stackedStacks(r: ResolvedMagPouch): SeamStack[] {
  return stackedCardStacks(
    { cellCount: r.cellCount, backHem: inToMm(r.backHemIn) },
    {
      atBack: r.isPalsMount ? [{ what: 'PALS back row', count: 1 }, { what: 'mount strap', count: 1 }] : [],
      atFront: r.facePals ? [{ what: 'face PALS bar', count: 1 }] : [],
      atBottom: r.isPalsMount ? [{ what: 'mount strap end (tab folded back)', count: 2 }] : [],
    },
  );
}

/** Warnings only the two-deep card raises. */
export function stackedWarnings(r: ResolvedMagPouch): string[] {
  const s = r.stacked;
  if (!s) return [];
  const w: string[] = [];
  const { back } = toStackedParams(r);
  const g = stackedBackGeometry(back);
  const above = r.backHeightAbovePouchIn;
  // A removable lid is its own piece: the back has no lid fold, so its top edge is the finished top.
  const sewnLid = r.hasFlap && r.flapLengthIn > 0 && r.lidStyle !== 'removable';
  const removable = r.lidStyle === 'removable';
  // A removable lid sets the back's height itself (hook + travel): only an entered value above that is a guess to warn about.
  if (!removable || (!r.backHeightAbovePouchDefaulted && above > r.lidBackRiseIn + 1e-9)) {
    w.push(
      `[mock-derived] Back height above the pouch ${r.backHeightAbovePouchDefaulted ? 'defaults to' : 'is set to'} ${inTxt(above)}${r.backHeightAbovePouchDefaulted ? ' (the back hem)' : ''}: ` +
        'the standalone card has no host panel, and no vault note or sewn sample gives this number yet (roadmap 2b). ' +
        `The back is cut ${mmTxt(g.cutW)} × ${mmTxt(g.cutH)} with the rear pouch mouth ${inTxt(above)} below ${sewnLid ? 'the lid fold' : 'its finished top edge'}. ` +
        'Sew a sample and enter what works.',
    );
  }
  if (r.wrapAllowanceDefaulted) {
    w.push(
      `[mock-derived] Wrap allowance defaults to ${inTxt(s.wrapAllowance)}; on camera it was 3 1/4", 3 1/2" and 3 3/4" in fifteen seconds (rigs/stacked-mag-cell-geometry.md). ` +
        `Pin scrap round two real magazines and measure before cutting the front pouches (front cell mark ${inTxt(s.frontCellMark)}).`,
    );
  }
  if (above < r.backHemIn - 1e-9) {
    w.push(
      `The back stands ${inTxt(above)} above the mouth, less than its ${inTxt(r.backHemIn)} hem: the top of the rear pouch is sewn through the doubled top hem. Raise the back to at least the hem or sew that end slowly.`,
    );
  }
  // A removable lid sets the back's height to at least hook + travel: an entered value below that is not used.
  const entered = r.backHeightAbovePouchEnteredIn;
  if (removable && entered !== undefined && entered < r.lidBackRiseIn - 1e-9) {
    w.push(
      `Back height above the pouch is ${inTxt(r.lidBackRiseIn)} for the removable lid (hook + travel); the entered ${inTxt(entered)} is too short and is not used.`,
    );
  }
  // A removable lid's raised back stands behind the rear magazine: it carries the loop field but hides nothing the hand needs.
  if (removable && above - s.exposedHeight > 1e-9) {
    w.push(
      `The raised back stands ${inTxt(above - s.exposedHeight)} above the rear magazine top to carry the lid's loop field: ` +
        'the rear magazine is drawn from the front and sides, not from behind.',
    );
  }
  if (!removable && above > s.exposedHeight + 1e-9) {
    w.push(
      `The back stands ${inTxt(above)} above the mouth but only ${inTxt(s.exposedHeight)} of magazine stands proud: the back covers the rear magazine's grab. Lower the back or lower the coverage.`,
    );
  }
  if (r.hasFlap && r.flapLengthIn > 0) {
    const channel = r.pullChannelDepthIn > 0 ? `, ${inTxt(r.pullChannelDepthIn)} pull channel` : '';
    const sum = `${inTxt(r.lidClimbIn)} up, ${inTxt(s.stackDepth)} across both magazines, ${inTxt(r.lidDownIn)} down, ${inTxt(r.closureOverlapIn)} lap${channel}`;
    const entered = Math.abs(r.flapLengthIn - r.lidComputedIn) > 1e-9;
    // A removable lid's length warning is the lid component's own always-on one.
    if (!removable) {
      w.push(
        (entered
          ? `[mock-derived] Lid length is set to ${inTxt(r.flapLengthIn)}; the arithmetic over the stack gives ${inTxt(r.lidComputedIn)} (${sum}). `
          : `[mock-derived] Lid length ${inTxt(r.flapLengthIn)} is arithmetic over the stack (${sum}); `) +
          'a sewn stack measures fatter than the sum and no vault note gives a lid over a stacked pair. Mock it over two loaded magazines before cutting.',
      );
    }
    if (r.retention === 'flap_velcro' && r.facePals && r.lidFrontClosure === 'velcro') {
      w.push(
        `The lid's ${inTxt(removable ? removableLidGeometry(toRemovableLidParams(r)).frontLoop / IN : r.loopLengthIn)} loop field and the face PALS bars share each front pouch face (${inTxt(s.pouchHeight)} tall): ` +
          'sew the loop over the bars or drop a bar where they cross, and check on a mock that the hook still finds loop.',
      );
    }
    if (!removable && r.flapLengthIn < r.lidComputedIn - 1e-9) {
      w.push(
        `The ${inTxt(r.flapLengthIn)} lid is ${inTxt(r.lidComputedIn - r.flapLengthIn)} shorter than the stack needs: it will not reach its closure on the front pouch faces. Clear the lid length to use ${inTxt(r.lidComputedIn)}.`,
      );
    }
  }
  return w;
}

export interface StackedCardBuild {
  pattern: Pattern;
  steps: Step[];
  warnings: string[];
  palsRows: number;
}

/** The whole two-deep build: pattern pieces, steps and the palsRows count. */
export function buildStackedCard(inputs: MagPouchInputs, r: ResolvedMagPouch): StackedCardBuild {
  const s = r.stacked;
  if (!s) throw new Error('buildStackedCard needs a two-deep pleated card (r.stacked is null).');
  const warnings: string[] = [];
  const n = r.cellCount;
  const { cells, back } = toStackedParams(r);
  const g = stackedBackGeometry(back);
  const bungee = r.retention === 'open_top_bungee';
  const velcroDot = r.retention === 'velcro_dot';
  const pouchHeightMm = cells.pouchHeight;

  const pieces: Piece[] = [buildStackedBackPanel(back), ...buildStackedCellPieces(cells)];

  const facePals = r.facePals
    ? buildFacePals({
        cellCount: n,
        cellSpan_mm: cells.frontCellMark,
        cellHeight_mm: pouchHeightMm,
        dependsOn: [SC_STEP_PREP],
        facePieceId: FRONT_POUCH_ID,
      })
    : null;
  if (facePals) {
    pieces.push(...facePals.pieces);
    warnings.push(...facePals.warnings);
  }

  let dotStep: Step | undefined;
  if (velcroDot) {
    const retention = buildRetention({ style: 'velcro_dot', cellCount: r.magazineCount, cellHeight_mm: pouchHeightMm });
    warnings.push(...retention.warnings);
    // The stack's own cell Velcro replaces the one-deep interior loop piece and step.
    pieces.push(...retention.pieces.filter((p) => p.id !== 'interior-loop'));
    dotStep = retention.steps.find((st) => st.id === 'retention-velcro-dot');
  }

  // A removable lid brings its own pieces, front closure included.
  const lid = hasRemovableLid(r) ? buildRemovableLid(toRemovableLidParams(r)) : null;
  if (lid) {
    pieces.push(...lid.pieces);
    warnings.push(...lid.warnings);
  }
  let lidVelcroPieces: Piece[] = [];
  if (r.retention === 'flap_velcro' && !lid) {
    const retention = buildRetention({ style: 'flap_velcro', hookLength_mm: inToMm(r.hookLengthIn), loopLength_mm: inToMm(r.loopLengthIn), cellCount: n, cellHeight_mm: pouchHeightMm });
    warnings.push(...retention.warnings);
    // One hook under the lid and one loop field on each front pouch face, per column.
    lidVelcroPieces = retention.pieces
      .filter((p) => p.id === 'velcro-hook' || p.id === 'velcro-loop')
      .map((p) => ({
        ...p,
        quantity: n,
        // buildRetention labels one strip; this card cuts one per column.
        annotations: p.annotations?.map((a) => (a.kind === 'label' && a.label ? { ...a, label: a.label.replace(' 1 × ', ` ${n} × `) } : a)),
      }));
    pieces.push(...lidVelcroPieces);
  }

  const attach = buildAttachment({
    style: inputs.attachment,
    finishedHeight_mm: inToMm(r.backHeightIn),
    finishedWidth_mm: inToMm(r.cellSpanIn * n),
    mountColumns: r.isPalsMount ? r.palsColumns : undefined,
  });
  // The off-grid back is already covered by the rear-cell warning in buildPattern.
  warnings.push(...attach.warnings.filter((x) => !x.includes('PALS column pitch')));
  pieces.push(...attach.pieces);
  const palsRows = r.isPalsMount ? palsRowCount(inToMm(r.backHeightIn)) : 0;

  // ── Steps ──────────────────────────────────────────────────────────────────
  const rearCutW = n * cells.rearCellWidth + 2 * POUCH_END_HEM_MM;
  const rearCutH = 2 * pouchHeightMm;
  const frontCutW = cells.frontCellMark + 2 * POUCH_END_HEM_MM;
  const frontCutH = 2 * pouchHeightMm + FRONT_POUCH_BOTTOM_HEM_MM;
  const dividerW = n * cells.rearCellWidth;
  const rear = inTxt(s.rearCellWidth);
  const hem = inTxt(r.backHemIn);
  const above = inTxt(r.backHeightAbovePouchIn);
  const lidFold = r.hasFlap && r.flapLengthIn > 0 && r.lidStyle !== 'removable';
  const topEdge = lidFold ? 'lid fold line' : 'finished top edge';
  const steps: Step[] = [];

  steps.push({
    id: SC_STEP_CUT,
    title: 'Cut the back, pouches and divider',
    body:
      'These are CUT sizes with every hem already included, so cut on the outer line. ' +
      `Back ${mmTxt(g.cutW)} × ${mmTxt(g.cutH)}. ` +
      `Rear pouch ${mmTxt(rearCutW)} × ${mmTxt(rearCutH)}, folded double at the mouth. ` +
      `${n} front pouch${n === 1 ? '' : 'es'}, each ${mmTxt(frontCutW)} × ${mmTxt(frontCutH)}. ` +
      `Divider ${mmTxt(dividerW)} × ${mmTxt(rearCutH)}, folded double. ` +
      'Cut the first one in cheap fabric.',
    dependsOn: [],
    refsPieces: [STACK_BACK_ID, REAR_POUCH_ID, FRONT_POUCH_ID, STACK_DIVIDER_ID],
    group: 'Cutting',
  });

  steps.push({
    id: SC_STEP_HEM_BACK,
    title: `Hem the back panel ${hem} on all four sides`,
    body:
      `Mark at ${inTxt(2 * r.backHemIn)} (twice the hem) and fold the raw edge to the mark on every side. ` +
      `The finished back is ${mmTxt(g.finishedW)} × ${mmTxt(g.finishedH)}${lidFold ? ` below a ${inTxt(r.flapLengthIn)} lid` : ''}. ` +
      `Mark the rear pouch mouth line ${above} below the ${topEdge}` +
      (n > 1 ? `, and mark the cell divisions every ${rear} from the inside of the side hem.` : '.'),
    dependsOn: [SC_STEP_CUT],
    refsPieces: [STACK_BACK_ID],
    group: 'Panels',
  });

  const backRowStep = attach.steps.find((st) => st.id === 'pals-back-rows');
  if (backRowStep) {
    backRowStep.dependsOn = [SC_STEP_HEM_BACK];
    steps.push(backRowStep);
  }

  const prepRefs = [REAR_POUCH_ID, FRONT_POUCH_ID];
  if (r.interiorLoop) prepRefs.push(STACK_CELL_VELCRO_ID);
  if (bungee) prepRefs.push(STACK_PULL_TAB_ID);
  steps.push({
    id: SC_STEP_PREP,
    title: 'Prepare the pouches before anything is sewn down',
    body:
      'Hem the ends of the rear pouch and the front pouches 1/2", then fold each at its mouth with the clean folded edge up.' +
      (r.interiorLoop
        ? ` Sew the ${inTxt(2)} loop on BOTH interior walls of every rear cell, stopping short of the cradle.`
        : '') +
      (bungee ? ' Anchor the pull tabs dead centre of each cell face now, before the face is sewn down.' : ''),
    dependsOn: [SC_STEP_CUT],
    refsPieces: prepRefs,
    group: 'Interior',
  });

  if (facePals) steps.push(...facePals.steps);

  const lidStep = (id: string) => lid?.steps.find((st) => st.id === id);
  const lidRootStep = lidStep(LID_STEP_ROOT_LOOP);
  if (lidRootStep) {
    // The loop field goes on the back wall before the rear pouch is sewn over it.
    lidRootStep.dependsOn = [SC_STEP_HEM_BACK];
    steps.push(lidRootStep);
  }
  const lidFrontStep = lidStep(LID_STEP_FRONT);
  if (lidFrontStep) {
    // The front loop fields (or cord anchors) go on the front pouches before they are sewn down.
    const facePalsSewId = facePals?.steps.find((s) => s.id === 'face-pals-sew')?.id;
    lidFrontStep.dependsOn = [SC_STEP_PREP, ...(facePalsSewId ? [facePalsSewId] : [])];
    steps.push(lidFrontStep);
  }

  const rearDeps = [SC_STEP_HEM_BACK, SC_STEP_PREP];
  if (backRowStep) rearDeps.push(backRowStep.id);
  if (lidRootStep) rearDeps.push(lidRootStep.id);
  if (facePals) rearDeps.push(...facePals.steps.map((st) => st.id));
  steps.push({
    id: SC_STEP_REAR,
    title: 'Sew the rear pouch to the back',
    body:
      `Set the rear pouch mouth on the mouth line, ${above} below the ${lidFold ? 'lid fold' : 'finished top'}. ` +
      `Sew the divisions at ${rear} pitch (magazine depth plus 1/2" of ease, not a PALS multiple) and the outer sides on the side hem folds. ` +
      'Sew the bottom first, then the divisions, then the sides.',
    dependsOn: rearDeps,
    refsPieces: [STACK_BACK_ID, REAR_POUCH_ID],
    group: 'Assembly',
  });

  steps.push({
    id: SC_STEP_FRONT,
    title: 'Divider and the front pouches',
    body:
      'Sew the divider over the rear pouch face. ' +
      (bungee ? 'Sew the 1" webbing bridge across the top between the layers; the back bungee anchors to it. ' : '') +
      `Sew each front pouch at ${inTxt(s.frontCellMark)} marks, ${inTxt(s.wrapAllowance)} more than the rear cell, so the face travels out over the rear magazine and back. ` +
      'The wrap was decided by feel on camera: pin scrap round two real magazines first. ' +
      `The stack is ${inTxt(s.stackDepth)} deep. Hem the front pouch bottoms 1".`,
    dependsOn: [SC_STEP_REAR, ...(lidFrontStep ? [lidFrontStep.id] : [])],
    refsPieces: [FRONT_POUCH_ID, STACK_DIVIDER_ID, ...(bungee ? [STACK_BRIDGE_ID] : [])],
    group: 'Assembly',
  });

  steps.push({
    id: SC_STEP_CRADLES,
    title: 'Cradles under each column',
    body:
      `Sew one ${inTxt(2)} cradle ${mmTxt(cells.cradleLength)} long under each column: the front end hemmed over at the pouch face, the back end sewn into the back's bottom hem. ` +
      'Sew it in several passes and never leave a raw end in the channel. ' +
      (bungee
        ? 'Burn and press 2 grommets per cradle, one cord per magazine: ' +
        (r.facePals ? 'the front cord through the face PALS, the back cord on the bridge' : 'both cords on the bridge at the divider') +
        ', knotted below the grommet. '
        : '') +
      `The magazine rides ${inTxt(s.exposedHeight)} proud of the mouth.`,
    dependsOn: [SC_STEP_FRONT],
    refsPieces: [STACK_CRADLE_ID, ...(bungee ? [STACK_BUNGEE_ID] : [])],
    group: 'Assembly',
  });

  const lidMake = lidStep(LID_STEP_MAKE);
  const lidFit = lidStep(LID_STEP_FIT);
  if (lidMake && lidFit) {
    lidMake.dependsOn = [SC_STEP_CUT];
    lidFit.dependsOn = [lidMake.id, LID_STEP_ROOT_LOOP, LID_STEP_FRONT, SC_STEP_CRADLES];
    steps.push(lidMake, lidFit);
  }

  if (lidFold) {
    const channel = r.pullChannelDepthIn;
    const closure =
      r.retention === 'flap_velcro'
        ? `One hook strip (${inTxt(r.hookLengthIn)}) per column goes under the lid and one loop field (${inTxt(r.loopLengthIn)}) on each front pouch face; make the loop longer than the hook by the adjustment you want.`
        : r.retention === 'flap_snap'
          ? 'Set one snap per column: the stud on the lid, the socket on that column\'s front pouch face.'
          : 'Sew a female buckle on a lid tab and a male buckle on an adjustable tail, one pair per column.';
    steps.push({
      id: SC_STEP_LID,
      title: 'Fold the lid over both magazines and fit its closure',
      body:
        `The lid is the top ${inTxt(r.flapLengthIn)} of the back panel. It folds forward at the lid fold, crosses the top of both magazines (${inTxt(s.stackDepth)} stack depth) and laps the front pouch faces. ` +
        closure +
        (channel > 0
          ? ` Fold the ${inTxt(channel)} tip back on itself and sew its sides to form the pull channel: a gloved finger hooks the channel to rip the lid.`
          : ''),
      dependsOn: [SC_STEP_CRADLES],
      refsPieces: [STACK_BACK_ID, ...lidVelcroPieces.map((p) => p.id)],
      group: 'Closure',
    });
  }

  if (dotStep) {
    dotStep.dependsOn = [SC_STEP_CRADLES];
    steps.push(dotStep);
  }
  for (const st of attach.steps.filter((x) => x.id !== 'pals-back-rows')) {
    st.dependsOn = [SC_STEP_CRADLES];
    steps.push(st);
  }
  steps.push(buildBatchNoteStep(r, [steps[steps.length - 1].id]));

  const pattern: Pattern = {
    id: `pouch-pleated_card-${Date.now()}`,
    name: `Stacked mag card: ${n} × 2 deep, ${PLATFORM_LABELS[r.platform]}`,
    pieces,
    description: steps.map((st) => `${st.title}: ${st.body}`).join('\n'),
    units: 'mm',
  };
  return { pattern, steps, warnings, palsRows };
}
