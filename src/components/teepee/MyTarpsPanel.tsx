import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumericField } from '../shared/fields/index.js';
import { formatLength, fromDisplay, unitLabel, type SavedTarp, type TeepeeUnits } from '../../lib/teepee/index.js';

interface Props {
  tarps: SavedTarp[];
  units: TeepeeUnits;
  add: (label: string, width: number, length: number, units: TeepeeUnits) => boolean;
  remove: (id: string) => void;
  /** The tarp in the width/length fields, mm. Given in the goals that have a tarp picker: shows "Save the tarp above". */
  current?: { width: number; length: number };
}

/** The user's saved tarps: a list with Remove, and a small form to add one. */
export function MyTarpsPanel({ tarps, units, add, remove, current }: Props) {
  const [label, setLabel] = useState('');
  const [width, setWidth] = useState<number | undefined>(undefined);
  const [length, setLength] = useState<number | undefined>(undefined);
  // A cleared form remounts its number boxes: they keep their typed text while focused.
  const [formKey, setFormKey] = useState(0);
  const unit = unitLabel(units, 'big');
  const valid = (v: number | undefined): v is number => v !== undefined && Number.isFinite(v) && v > 0;

  const clear = () => { setLabel(''); setWidth(undefined); setLength(undefined); setFormKey((k) => k + 1); };
  // Typed sizes are in the display unit: a units switch would silently reinterpret them, so start the form over.
  useEffect(() => { setWidth(undefined); setLength(undefined); setFormKey((k) => k + 1); }, [units]);
  const save = () => {
    if (!valid(width) || !valid(length)) return;
    if (add(label, fromDisplay(width, units, 'big'), fromDisplay(length, units, 'big'), units)) clear();
  };
  const saveCurrent = () => {
    if (current && add(label, current.width, current.length, units)) clear();
  };

  return (
    <div data-testid="my-tarps" className="space-y-3">
      {tarps.length === 0 ? (
        <p className="text-xs text-muted-foreground">No tarps saved yet.</p>
      ) : (
        <ul className="space-y-1">
          {tarps.map((t) => (
            <li key={t.id} data-testid="saved-tarp" className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium">{t.label}</span>
              <span className="text-muted-foreground">{formatLength(t.width, units, 'big')} × {formatLength(t.length, units, 'big')}</span>
              <Button type="button" variant="outline" size="sm" className="h-6 px-2 text-xs" aria-label={`Remove ${t.label}`} onClick={() => remove(t.id)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-2">
        <div className="space-y-1">
          <Label htmlFor="tarp_label" className="text-xs">Label</Label>
          <Input id="tarp_label" type="text" value={label} placeholder="e.g. 16x20 brown" className="h-8 text-xs" onChange={(e) => setLabel(e.target.value)} />
        </div>
        <NumericField key={`w${formKey}`} id="new_tarp_width" label="Width" units={unit} value={width} step="any" onChange={setWidth} />
        <NumericField key={`l${formKey}`} id="new_tarp_length" label="Length" units={unit} value={length} step="any" onChange={setLength} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={!valid(width) || !valid(length)} onClick={save}>Save tarp</Button>
          {current && (
            <Button type="button" variant="outline" size="sm" onClick={saveCurrent}>Save the tarp above</Button>
          )}
        </div>
      </div>
    </div>
  );
}
