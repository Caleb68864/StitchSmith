import { NumericField, SelectField } from '../shared/fields/index.js';
import {
  STANDARD_TARPS,
  fromDisplay,
  toDisplay,
  unitLabel,
  type SavedTarp,
  type TeepeeInputs,
} from '../../lib/teepee/index.js';

const SAME_TARP_MM = 0.5;

interface Props {
  inputs: TeepeeInputs;
  savedTarps: SavedTarp[];
  update: (patch: Partial<TeepeeInputs>) => void;
}

/** A select of saved and standard tarps that fills the width and length fields under it; typing a new size reads "Other size". */
export function TarpPicker({ inputs, savedTarps, update }: Props) {
  const { units } = inputs;
  const options = [
    ...savedTarps.map((t) => ({ value: `saved:${t.id}`, label: `My tarp: ${t.label}`, width: t.width, length: t.length })),
    ...STANDARD_TARPS.map((t) => ({ value: t.id, label: t.label, width: t.width, length: t.length })),
  ];
  const lo = Math.min(inputs.tarp_width, inputs.tarp_length);
  const hi = Math.max(inputs.tarp_width, inputs.tarp_length);
  const matching = options.find((o) => Math.abs(lo - o.width) <= SAME_TARP_MM && Math.abs(hi - o.length) <= SAME_TARP_MM);
  const unit = unitLabel(units, 'big');

  const size = (key: 'tarp_width' | 'tarp_length', label: string, help?: string) => (
    <NumericField
      id={key}
      label={label}
      value={toDisplay(inputs[key], units, 'big')}
      units={unit}
      help={help}
      step="any"
      onChange={(v) => { if (v !== undefined && Number.isFinite(v)) update({ [key]: fromDisplay(v, units, 'big') }); }}
    />
  );

  return (
    <div className="space-y-3">
      <SelectField
        id="tarp_choice"
        label="Tarp"
        value={matching?.value ?? 'custom'}
        options={[...options.map(({ value, label }) => ({ value, label })), { value: 'custom', label: 'Other size' }]}
        onChange={(value) => {
          const o = options.find((x) => x.value === value);
          if (o) update({ tarp_width: o.width, tarp_length: o.length });
        }}
      />
      {size('tarp_width', 'Tarp width', 'Measure the tarp: nominal sizes run 3–6 in short.')}
      {size('tarp_length', 'Tarp length')}
    </div>
  );
}
