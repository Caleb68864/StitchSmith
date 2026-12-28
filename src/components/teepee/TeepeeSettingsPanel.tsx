import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { ChoiceField, CollapsibleSection, NumericField, SectionHeader } from '../shared/fields/index.js';
import {
  fromDisplay,
  joinSheets,
  roomiestAngle,
  toDisplay,
  unitLabel,
  wholeTarpAngle,
  SECTOR_ANGLE_HELP,
  formatLength,
  type SavedTarp,
  type TeepeeGoal,
  type TeepeeInputs,
  type TeepeeResult,
  type TeepeeUnits,
} from '../../lib/teepee/index.js';
import { SliderField } from './SliderField.js';
import { TarpPicker } from './TarpPicker.js';
import { MyTarpsPanel } from './MyTarpsPanel.js';

type NumericKey = { [K in keyof TeepeeInputs]: TeepeeInputs[K] extends number ? K : never }[keyof TeepeeInputs];
type Size = 'big' | 'small';

export interface SavedTarpsApi {
  tarps: SavedTarp[];
  add: (label: string, width: number, length: number, units: TeepeeUnits) => boolean;
  remove: (id: string) => void;
}

interface Props {
  goal: TeepeeGoal;
  /** Inputs with the goal's mode and tarp count already applied. */
  inputs: TeepeeInputs;
  savedTarps: SavedTarpsApi;
  model: TeepeeResult;
  update: (patch: Partial<TeepeeInputs>) => void;
  reset: () => void;
}

const FT = 304.8;

export function TeepeeSettingsPanel({ goal, inputs, savedTarps, model, update, reset }: Props) {
  const { units } = inputs;

  /** One length field: display value, units label and write-back conversion live here and nowhere else. */
  function length(
    key: NumericKey,
    label: string,
    size: Size,
    opts: { help?: string; slider?: { minMm: number; maxMm: number; stepBig?: number } } = {},
  ): ReactNode {
    const shown = toDisplay(inputs[key], units, size);
    const unit = unitLabel(units, size);
    const set = (v: number) => update({ [key]: fromDisplay(v, units, size) } as Partial<TeepeeInputs>);
    if (!opts.slider) {
      return (
        <NumericField
          id={key}
          label={label}
          value={shown}
          units={unit}
          help={opts.help}
          step="any"
          onChange={(v) => { if (v !== undefined && Number.isFinite(v)) set(v); }}
        />
      );
    }
    const { minMm, maxMm } = opts.slider;
    const step = size === 'big' ? (units === 'ft' ? 0.25 : 0.05) : 1;
    return (
      <SliderField
        id={key}
        label={label}
        value={shown}
        units={unit}
        help={opts.help}
        step={step}
        min={toDisplay(minMm, units, size)}
        max={toDisplay(maxMm, units, size)}
        onChange={set}
      />
    );
  }

  const degrees = (key: NumericKey, label: string, min: number, max: number, help?: string) => (
    <SliderField id={key} label={label} value={inputs[key]} units="°" min={min} max={max} step={1} help={help} onChange={(v) => update({ [key]: v } as Partial<TeepeeInputs>)} />
  );

  const offsetMax = model.ok ? Math.max(model.cone.baseRadius, 300) : 3000;
  const offset = (key: NumericKey, label: string) => length(key, label, 'small', { slider: { minMm: 0, maxMm: offsetMax } });
  const bearing = (key: NumericKey, label: string, help?: string) => degrees(key, label, 0, 359, help);

  // Tarp sheet maths for the angle presets.
  const sheet = joinSheets(inputs.tarp_width, inputs.tarp_length, inputs.tarp_count, inputs.join_edge, inputs.seam_allowance);
  // Rounded down so the radius stays limited by the long edge (rounding up would cost radius).
  const whole = Math.floor(wholeTarpAngle(sheet.long, sheet.short) * 10 + 1e-9) / 10;
  const roomiest = roomiestAngle(sheet.long, sheet.short, { hem: inputs.hem, overlap: inputs.overlap, apexCut: inputs.apex_cut }, inputs.person_height + 150);
  const presets: Array<{ label: string; angle: number | null }> = [
    { label: '180° classic', angle: 180 },
    { label: '220°', angle: 220 },
    { label: '240° balanced', angle: 240 },
    { label: '270° widest', angle: 270 },
    { label: 'Whole tarp', angle: whole },
    { label: 'Roomiest standing', angle: roomiest },
  ];

  const small = (mm: number) => formatLength(mm, units, 'small');

  const tallest = length('person_height', 'Tallest person', 'big', {
    help: 'Sets the standing-room option and the figure in the 3D scene.',
  });
  const myTarps = (withCurrent: boolean) => (
    <CollapsibleSection title="My tarps" summary={savedTarps.tarps.length === 0 ? 'none saved' : `${savedTarps.tarps.length} saved`}>
      <MyTarpsPanel
        tarps={savedTarps.tarps}
        units={units}
        add={savedTarps.add}
        remove={savedTarps.remove}
        current={withCurrent ? { width: inputs.tarp_width, length: inputs.tarp_length } : undefined}
      />
    </CollapsibleSection>
  );

  return (
    <div className="space-y-4">
      {goal === 'most' && (
        <div className="space-y-3">
          <SectionHeader>Tarp</SectionHeader>
          <TarpPicker inputs={inputs} savedTarps={savedTarps.tarps} update={update} />
          {tallest}
          {myTarps(true)}
        </div>
      )}

      {goal === 'angle' && (
        <div className="space-y-3">
          <SectionHeader>Tarp</SectionHeader>
          <TarpPicker inputs={inputs} savedTarps={savedTarps.tarps} update={update} />
          <ChoiceField
            label="Tarps sewn together"
            value={String(inputs.tarp_count)}
            options={[{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }]}
            onChange={(v) => update({ tarp_count: Number(v) })}
          />
          {inputs.tarp_count > 1 && (
            <ChoiceField
              label="Joined along"
              value={inputs.join_edge}
              options={[{ value: 'long', label: 'long edges' }, { value: 'short', label: 'short edges' }]}
              onChange={(join_edge) => update({ join_edge })}
            />
          )}
          {degrees('sector_angle', 'Sector angle', 120, 330, SECTOR_ANGLE_HELP)}
          {model.ok && inputs.cut_radius > 0 && Math.abs(model.cone.cutRadius - inputs.cut_radius) < 1e-6 && (
            <p className="text-xs text-muted-foreground" data-testid="planned-radius">
              Cut at the planned radius, {formatLength(inputs.cut_radius, units, 'big')}, not the most this tarp takes.{' '}
              <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => update({ cut_radius: 0 })}>Fill the tarp instead</Button>
            </p>
          )}
          <div role="group" aria-label="Sector angle presets" className="flex flex-wrap gap-1">
            {presets.map((p) => (
              <Button
                key={p.label}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={p.angle === null}
                // These angles are worked out for the whole tarp, so they also lift a planned-radius cap.
                onClick={() => p.angle !== null && update({ sector_angle: p.angle, cut_radius: 0 })}
              >
                {p.label}
              </Button>
            ))}
          </div>
          {myTarps(true)}
        </div>
      )}

      {goal === 'size' && (
        <div className="space-y-3">
          <SectionHeader>Tent</SectionHeader>
          {inputs.reverse_by === 'height' && length('target_height', 'Height', 'big', { slider: { minMm: 3 * FT, maxMm: 16 * FT } })}
          {length('target_diameter', 'Floor width (diameter)', 'big', { slider: { minMm: 4 * FT, maxMm: 30 * FT } })}
          {tallest}
          <CollapsibleSection title="Advanced" summary={inputs.reverse_by === 'height' ? 'set by height' : 'set by angle'}>
            <ChoiceField
              label="Set"
              value={inputs.reverse_by}
              options={[{ value: 'height', label: 'Height' }, { value: 'angle', label: 'Sector angle' }]}
              onChange={(reverse_by) => update({ reverse_by })}
            />
            {inputs.reverse_by === 'angle'
              && degrees('target_angle', 'Sector angle', 120, 330, SECTOR_ANGLE_HELP)}
            {length('fabric_width', 'Fabric width', 'small', { help: 'Usable width of the yard goods, selvedge to selvedge.' })}
          </CollapsibleSection>
          {myTarps(false)}
        </div>
      )}

      <ChoiceField
        label="Units"
        value={inputs.units}
        options={[{ value: 'ft', label: 'ft' }, { value: 'm', label: 'm' }]}
        onChange={(u) => update({ units: u })}
      />

      <CollapsibleSection title="Allowances" summary={`hem ${small(inputs.hem)}, seam ${small(inputs.seam_allowance)}`}>
        {length('hem', 'Hem', 'small', { help: 'Turned up along the arc; the finished slant is the cut radius minus this.' })}
        {length('overlap', 'Overlap at the hem', 'small', { help: 'How far the two straight edges lap at the door seam; 4–6 in seals it.' })}
        {length('apex_cut', 'Apex cut radius', 'small', { help: 'Slant radius cut away at the top for the pipe or a pole cap; 0 for none.' })}
        {length('seam_allowance', 'Seam allowance', 'small', { help: 'Taken from each piece at every sewn join: joined tarps, strips and gores.' })}
      </CollapsibleSection>

      <CollapsibleSection title="Door" summary={`${small(inputs.door_height)} × ${small(inputs.door_width)}`}>
        {length('door_height', 'Door height', 'small')}
        {length('door_width', 'Door width', 'small')}
      </CollapsibleSection>

      <CollapsibleSection title="Stove" summary={`${small(inputs.stove_length)} long`}>
        {length('stove_length', 'Stove length', 'small')}
        {length('stove_width', 'Stove width', 'small')}
        {length('stove_height', 'Firebox height', 'small')}
        {length('stove_leg', 'Leg height', 'small')}
        {length('pipe_diameter', 'Pipe diameter', 'small')}
        {length('stove_clearance', 'Clearance to fabric', 'small', { help: 'Most tent stoves ask for 18 in to anything that burns.' })}
        {offset('stove_offset', 'Stove distance from centre')}
        {bearing('stove_bearing', 'Stove bearing', '0° is the door; 90° is to its left seen from above.')}
      </CollapsibleSection>

      <CollapsibleSection title="Person and cot" summary={`person ${small(inputs.person_height)}`}>
        {goal === 'angle' && length('person_height', 'Person height', 'big')}
        {offset('person_offset', 'Person distance from centre')}
        {bearing('person_bearing', 'Person bearing')}
        {length('cot_length', 'Cot length', 'big')}
        {length('cot_width', 'Cot width', 'small')}
        {length('cot_height', 'Cot height', 'small')}
        {offset('cot_offset', 'Cot distance from centre')}
        {bearing('cot_bearing', 'Cot bearing')}
      </CollapsibleSection>

      <Button type="button" variant="outline" size="sm" onClick={reset}>Reset to defaults</Button>
    </div>
  );
}
