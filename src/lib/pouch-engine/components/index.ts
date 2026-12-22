export type { FlapStyle, FlapSpec } from './flap.js';
export { defaultFlapSpec, validateFlapSpec } from './flap.js';
export type { ClosureStyle, ClosureSpec } from './closure.js';
export { defaultClosureSpec, validateClosureSpec } from './closure.js';
export type { AttachmentStyle, AttachmentSpec, AttachmentResult } from './attachment.js';
export {
  buildAttachment,
  palsRowCount,
  palsColumnCount,
  PALS_ROW_PITCH_MM,
  PALS_COLUMN_PITCH_MM,
  PALS_WEBBING_WIDTH_MM,
} from './attachment.js';
export type { DrainageStyle, DrainageSpec, DrainageResult } from './drainage.js';
export { buildDrainage, GROMMET_EXPOSURE_WARNING } from './drainage.js';
export type { RetentionStyle, RetentionSpec, RetentionResult } from './retention.js';
export { buildRetention, INTERIOR_LOOP_WIDTH_MM, HOOK_DOT_SIZE_MM } from './retention.js';
export type { CradleSpec, CradleResult } from './cradle.js';
export { buildCradles, CRADLE_DEFAULT_LENGTH_MM } from './cradle.js';
export type { FacePalsSpec, FacePalsResult } from './facePals.js';
export { buildFacePals, FACE_PALS_BARS_PER_CELL } from './facePals.js';
export type {
  LidStyle, LidFrontClosure, RemovableLidParams, RemovableLidGeometry, RemovableLidResult, RemovableLidBomRow, RemovableLidAnchors,
} from './removableLid.js';
export {
  buildRemovableLid, removableLidGeometry, removableLidBom, removableLidAnchors, LID_PIECE_ID, LID_ROOT_HOOK_ID, LID_ROOT_LOOP_ID,
  LID_FRONT_HOOK_ID, LID_FRONT_LOOP_ID, LID_ROOT_HOOK_MARK_ID, LID_FRONT_HOOK_MARK_ID,
  LID_STEP_ROOT_LOOP, LID_STEP_MAKE, LID_STEP_FRONT, LID_STEP_FIT,
  LID_BUNGEE_ID, LID_BUNGEE_TAB_ID,
  DEFAULT_LID_BUNGEE_LENGTH_MM, DEFAULT_LID_PULL_TAB_MM,
  DEFAULT_LID_FRONT_HOOK_MM, DEFAULT_LID_FRONT_LOOP_MM,
} from './removableLid.js';
