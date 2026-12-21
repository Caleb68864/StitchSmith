import { NumericField } from '../shared/fields/index.js';

export interface SliderFieldProps {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step: number;
  units?: string;
  help?: string;
}

/** A NumericField with a range slider under it. Typing may go past the slider's range; a cleared box is ignored. */
export function SliderField({ id, label, value, onChange, min, max, step, units, help }: SliderFieldProps) {
  const shown = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  return (
    <div className="space-y-1">
      <NumericField
        id={id}
        label={label}
        value={value}
        units={units}
        step={step}
        help={help}
        onChange={(v) => { if (v !== undefined && Number.isFinite(v)) onChange(v); }}
      />
      <input
        type="range"
        id={`${id}-slider`}
        aria-label={`${label} slider`}
        min={min}
        max={max}
        step={step}
        value={shown}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-primary"
      />
    </div>
  );
}
