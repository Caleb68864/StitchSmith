/**
 * Pouch Engine — public API
 *
 * Usage:
 *   import { buildPouch } from './pouch-engine/index.js';
 *   const { pattern, warnings } = buildPouch({ ... });
 */

import type { Pattern } from '../pattern-engine/graph/Pattern.js';
import type { PouchSpec, PouchResult } from './construction/ConstructionStrategy.js';
import { foldedT } from './construction/foldedT.js';
import { pleatedCard } from './construction/pleatedCard.js';
import { boxedGusset } from './construction/boxedGusset.js';
import { centerGusset } from './construction/centerGusset.js';
import { taco } from './construction/taco.js';
import { foldedTDefaults } from './construction/foldedT.js';
import { boxedGussetDefaults } from './construction/boxedGusset.js';
import { centerGussetDefaults } from './construction/centerGusset.js';
import { tacoDefaults } from './construction/taco.js';

// ─── Public type re-exports ───────────────────────────────────────────────────

export type {
  AttachmentStyle,
  AttachmentSpec,
  AttachmentResult,
} from './components/attachment.js';
export { buildAttachment, palsRowCount, palsColumnCount, PALS_COLUMN_PITCH_MM } from './components/attachment.js';
export type {
  DrainageStyle,
  DrainageSpec,
  DrainageResult,
} from './components/drainage.js';
export { buildDrainage, GROMMET_EXPOSURE_WARNING } from './components/drainage.js';

export type { CarriedObject } from './object/index.js';
export type { FitParams } from './fit/index.js';
export type { StackedCellInput, StackedCellGeometry, StackedCellError } from './fit/stacked.js';
export { stackedCellGeometry, validateStackedCells } from './fit/stacked.js';
export type {
  PouchSpec,
  PouchResult,
  ConstructionMethod,
  PleatedCardParams,
  CardBottomStyle,
} from './construction/ConstructionStrategy.js';
export {
  pleatedCardGeometry,
  pleatedCardWarnings,
  pleatedCardStacks,
  MIN_PUCKER_PER_SIDE_MM,
  PC_STEP_CUT,
  PC_STEP_HEM_BACK,
  PC_STEP_HEM_FACE,
  PC_STEP_MARK,
  PC_STEP_INTERIOR,
  PC_STEP_JOIN_BOTTOM,
  PC_STEP_JOIN_DIVISIONS,
  PC_STEP_JOIN_SIDES,
  PC_STEP_BOTTOM,
  PC_STEP_LID,
} from './construction/pleatedCard.js';
export type { PleatedCardGeometry, CardExtraLayers } from './construction/pleatedCard.js';
export type { RetentionStyle, RetentionSpec, RetentionResult } from './components/retention.js';
export { buildRetention } from './components/retention.js';
export type { CradleSpec, CradleResult } from './components/cradle.js';
export { buildCradles } from './components/cradle.js';
export type { FacePalsSpec, FacePalsResult } from './components/facePals.js';
export { buildFacePals } from './components/facePals.js';
export type {
  LidStyle, LidFrontClosure, RemovableLidParams, RemovableLidGeometry, RemovableLidResult, RemovableLidBomRow, RemovableLidAnchors,
} from './components/removableLid.js';
export {
  buildRemovableLid, removableLidGeometry, removableLidBom, removableLidAnchors, LID_PIECE_ID, LID_ROOT_HOOK_ID, LID_ROOT_LOOP_ID,
  LID_FRONT_HOOK_ID, LID_FRONT_LOOP_ID, LID_ROOT_HOOK_MARK_ID, LID_FRONT_HOOK_MARK_ID,
  LID_STEP_ROOT_LOOP, LID_STEP_MAKE, LID_STEP_FRONT, LID_STEP_FIT,
  LID_BUNGEE_ID, LID_BUNGEE_TAB_ID,
  DEFAULT_LID_BUNGEE_LENGTH_MM, DEFAULT_LID_PULL_TAB_MM,
  DEFAULT_LID_FRONT_HOOK_MM, DEFAULT_LID_FRONT_LOOP_MM,
} from './components/removableLid.js';
export { NotImplementedError } from './construction/ConstructionStrategy.js';
export {
  REAR_POUCH_ID, FRONT_POUCH_ID, STACK_DIVIDER_ID, STACK_BRIDGE_ID, STACK_CRADLE_ID, STACK_PULL_TAB_ID,
  STACK_BUNGEE_ID, STACK_CELL_VELCRO_ID, STACK_BACK_ID, CELL_VELCRO_MM, FRONT_POUCH_BOTTOM_HEM_MM,
  POUCH_END_HEM_MM, BRIDGE_WEBBING_MM, buildStackedCellPieces, stackedBackGeometry, buildStackedBackPanel,
  stackedCardStacks, stackedCellAssembly, FRONT_POUCH_LAYER_GAP_MM,
} from './construction/index.js';
export type {
  StackedCellPieceParams, StackedBackParams, StackedBackGeometry, StackedExtraLayers,
  StackedAssemblyParams, StackedAssemblyParts,
} from './construction/index.js';
export { foldedTDefaults } from './construction/foldedT.js';
export { boxedGussetDefaults } from './construction/boxedGusset.js';
export { centerGussetDefaults } from './construction/centerGusset.js';
export { tacoDefaults } from './construction/taco.js';

// ─── Aggregated defaults ──────────────────────────────────────────────────────

/**
 * Convenience re-export: all strategy defaults in one object.
 * Consumers can import `{ defaults }` from the engine root.
 */
export const defaults = {
  folded_t: foldedTDefaults,
  pleated_card: {},
  boxed_gusset: boxedGussetDefaults,
  center_gusset: centerGussetDefaults,
  taco: tacoDefaults,
} as const;

// ─── Build entry point ────────────────────────────────────────────────────────

/**
 * Generate a complete pouch pattern from a {@link PouchSpec}.
 *
 * @throws {NotImplementedError} when `spec.construction` is not yet implemented.
 */
export function buildPouch(spec: PouchSpec): PouchResult {
  const strategy = {
    folded_t: foldedT,
    pleated_card: pleatedCard,
    boxed_gusset: boxedGusset,
    center_gusset: centerGusset,
    taco: taco,
  }[spec.construction];

  const { pieces, steps, warnings } = strategy(spec);

  const pattern: Pattern = {
    id: `pouch-${spec.construction}-${Date.now()}`,
    name: `Pouch (${spec.construction.replace(/_/g, ' ')})`,
    pieces,
    description: steps.map((s) => `${s.title}: ${s.body}`).join('\n'),
    units: spec.units ?? 'mm',
  };

  return { pattern, warnings, steps };
}
