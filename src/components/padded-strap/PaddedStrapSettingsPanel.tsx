import { NumericField, ChoiceField, UnitToggle } from '../shared/fields/index.js';
import type { PaddedStrapInputs, StrapMode, StrapCurve, PadArchitecture, EdgeFinish, StrapHardware, RoutingSide, TailEnd } from '../../generators/padded-strap/types.js';
import { convertLengthValues, type UnitSystem } from '../../utils/units.js';

// Fields entered in the display unit; foam, webbing, allowance, adjustment and slot pitch are always mm.
const DISPLAY_UNIT_FIELDS = ['pad_length', 'pad_width', 'torso_length', 'gusset_depth', 'tail_length', 'cross_strap_height', 'pad_spread', 'drop_leg_length', 'vertical_strap_len', 'drop_adjust'] as const;

interface Props {
  inputs: PaddedStrapInputs;
  errors: Record<string, string>;
  onChange: (changes: Partial<PaddedStrapInputs>) => void;
}



const MODES: { value: StrapMode; label: string }[] = [
  { value: 'pack_pair', label: 'Pack strap pair' },
  { value: 'h_harness', label: 'H-harness (chest rig)' },
  { value: 'lbv_set', label: 'LBV shoulder set' },
];
const CURVES: { value: StrapCurve; label: string }[] = [
  { value: 'straight', label: 'Straight' },
  { value: 'j_curve', label: 'J-curve' },
  { value: 's_curve', label: 'S-curve' },
];
const ARCHITECTURES: { value: PadArchitecture; label: string }[] = [
  { value: 'foam_sandwich_mesh', label: 'Foam + mesh, bound' },
  { value: 'webbing_tacked_ends', label: 'Webbing tacked into ends' },
  { value: 'webbing_through_quilted', label: 'Webbing full length, quilted' },
  { value: 'crushable_sleeve', label: 'Crushable sleeve' },
  { value: 'none', label: 'Slick webbing' },
];
const FINISHES: { value: EdgeFinish; label: string }[] = [
  { value: 'bound', label: 'Bound' },
  { value: 'turned', label: 'Turned' },
];
const HARDWARE: { value: StrapHardware; label: string }[] = [
  { value: 'ladderlock', label: 'Ladderlock' },
  { value: 'side_release', label: 'Side-release' },
  { value: 'tri_glide', label: 'Tri-glide' },
];
const TAIL_ENDS: { value: TailEnd; label: string }[] = [
  { value: 'hardware', label: 'Sewn to hardware' },
  { value: 'stop', label: 'Free, folded stop' },
];
const SIDES: { value: RoutingSide; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'both', label: 'Both' },
  { value: 'none', label: 'None' },
];

export function PaddedStrapSettingsPanel({ inputs, errors, onChange }: Props) {
  const units = inputs.units ?? 'in';
  const mode = inputs.mode ?? 'pack_pair';
  const h = mode === 'h_harness';
  const lbv = mode === 'lbv_set';
  const step = units === 'in' ? 0.125 : 1;

  function handleUnitsChange(next: UnitSystem) {
    if (next === units) return;
    onChange({ units: next, ...convertLengthValues(inputs, DISPLAY_UNIT_FIELDS, units, next) });
  }

  return (
    <div className="rounded border border-border p-3 space-y-4">
      <ChoiceField label="Build" value={mode} options={MODES} onChange={v => onChange({ mode: v, curve: undefined, architecture: undefined, webbing_width: undefined, hardware: undefined })} />

      <h2 className="text-xs font-semibold">Pad</h2>
      <div className="grid grid-cols-2 gap-3">
        <NumericField id="pad-length" label={`Pad length (${units})`} value={inputs.pad_length} error={errors['pad_length']} step={step} placeholder={h ? 'mock it' : undefined} onChange={v => onChange({ pad_length: v })} />
        <NumericField id="pad-width" label={`Pad width (${units})`} value={inputs.pad_width} error={errors['pad_width']} step={step} placeholder={h ? 'mock it' : undefined} onChange={v => onChange({ pad_width: v })} />
        <NumericField id="foam-thickness" label="Foam thickness (mm)" value={inputs.foam_thickness} error={errors['foam_thickness']} step={1} placeholder={h ? '10' : '8'} onChange={v => onChange({ foam_thickness: v })} />
        <NumericField id="webbing-width" label="Webbing width (mm)" value={inputs.webbing_width} error={errors['webbing_width']} step={1} placeholder={h ? '38' : '25'} onChange={v => onChange({ webbing_width: v })} />
        <NumericField id="seam-allowance" label="Seam allowance (mm, turned)" value={inputs.seam_allowance} error={errors['seam_allowance']} step={1} placeholder="10" onChange={v => onChange({ seam_allowance: v })} />
      </div>
      <ChoiceField label="Curve" value={inputs.curve ?? (h ? 'straight' : 'j_curve')} options={CURVES} onChange={v => onChange({ curve: v })} />
      <ChoiceField label="Construction" value={inputs.architecture ?? (h ? 'webbing_through_quilted' : 'foam_sandwich_mesh')} options={ARCHITECTURES} onChange={v => onChange({ architecture: v })} />
      <ChoiceField label="Edge finish" value={inputs.edge_finish ?? 'bound'} options={FINISHES} onChange={v => onChange({ edge_finish: v })} />
      <ChoiceField label="Hardware" value={inputs.hardware ?? (h ? 'side_release' : 'ladderlock')} options={HARDWARE} onChange={v => onChange({ hardware: v })} />

      {lbv ? (
        <>
          <h2 className="text-xs font-semibold">Verticals</h2>
          <div className="grid grid-cols-2 gap-3">
            <NumericField id="vertical-strap-len" label={`Vertical strap cut (${units})`} value={inputs.vertical_strap_len} error={errors['vertical_strap_len']} step={step} placeholder={units === 'in' ? '24' : '610'} onChange={v => onChange({ vertical_strap_len: v })} />
            <NumericField id="drop-adjust" label={`Drop to fund (${units})`} value={inputs.drop_adjust} error={errors['drop_adjust']} step={step} placeholder={units === 'in' ? '12' : '305'} onChange={v => onChange({ drop_adjust: v })} />
          </div>
        </>
      ) : !h ? (
        <>
          <h2 className="text-xs font-semibold">Tail (derived from torso and gusset)</h2>
          <div className="grid grid-cols-2 gap-3">
            <NumericField id="torso-length" label={`Bag height / torso (${units})`} value={inputs.torso_length} error={errors['torso_length']} step={step} onChange={v => onChange({ torso_length: v })} />
            <NumericField id="gusset-depth" label={`Gusset depth (${units})`} value={inputs.gusset_depth} error={errors['gusset_depth']} step={step} onChange={v => onChange({ gusset_depth: v })} />
            <NumericField id="tail-length" label={`Tail override (${units})`} value={inputs.tail_length} error={errors['tail_length']} step={step} placeholder="derived" onChange={v => onChange({ tail_length: v })} />
            {inputs.tail_end === 'stop' && (
              <NumericField id="stop-fold-mark" label="Stop fold mark (mm)" value={inputs.stop_fold_mark} error={errors['stop_fold_mark']} step={1} placeholder="88.9 (3.5″)" mockDerived onChange={v => onChange({ stop_fold_mark: v })} />
            )}
          </div>
          <ChoiceField label="Tail end" value={inputs.tail_end ?? 'hardware'} options={TAIL_ENDS} onChange={v => onChange({ tail_end: v })} />
        </>
      ) : (
        <>
          <h2 className="text-xs font-semibold">H geometry</h2>
          <div className="grid grid-cols-2 gap-3">
            <NumericField id="cross-strap-height" label={`Cross strap from pad top (${units})`} value={inputs.cross_strap_height} error={errors['cross_strap_height']} step={step} placeholder="mock it" mockDerived onChange={v => onChange({ cross_strap_height: v })} />
            <NumericField id="pad-spread" label={`Pad spread at cross strap (${units})`} value={inputs.pad_spread} error={errors['pad_spread']} step={step} placeholder="mock it" mockDerived onChange={v => onChange({ pad_spread: v })} />
            <NumericField id="drop-leg-length" label={`Corner drop legs (${units})`} value={inputs.drop_leg_length} error={errors['drop_leg_length']} step={step} placeholder="mock it" mockDerived onChange={v => onChange({ drop_leg_length: v })} />
            <NumericField id="chest-adjust" label="Chest adjustment (mm)" value={inputs.chest_adjust_range} error={errors['chest_adjust_range']} step={1} placeholder="203 (8″)" onChange={v => onChange({ chest_adjust_range: v })} />
            <NumericField id="slot-pitch" label="Slot pitch (mm)" value={inputs.slot_pitch} error={errors['slot_pitch']} step={1} placeholder="25.4" onChange={v => onChange({ slot_pitch: v })} />
            <NumericField id="hydration-channels" label="Hydration channels (unsewn)" value={inputs.hydration_channels} error={errors['hydration_channels']} step={1} placeholder="2" onChange={v => onChange({ hydration_channels: v })} />
            <NumericField id="front-pals-rows" label="Front PALS rows" value={inputs.front_pals_rows} error={errors['front_pals_rows']} step={1} placeholder="2" onChange={v => onChange({ front_pals_rows: v })} />
          </div>
          <ChoiceField label="Routing shoulder" value={inputs.routing_side ?? 'left'} options={SIDES} onChange={v => onChange({ routing_side: v })} />
        </>
      )}
      <UnitToggle value={units} onChange={handleUnitsChange} />
    </div>
  );
}
