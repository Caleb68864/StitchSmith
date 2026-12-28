import type { MagPouchInputs, RetentionStyle } from '../../../generators/mag-pouch/types.js';
import {
  DEFAULT_HOOK_LENGTH_IN,
  DEFAULT_LOOP_LENGTH_IN,
  DEFAULT_CLOSURE_OVERLAP_IN,
  DEFAULT_LID_ROOT_HOOK_IN,
  DEFAULT_LID_ROOT_TRAVEL_IN,
} from '../../../generators/mag-pouch/defaults.js';
import { TWO_DEEP_RETENTION } from '../../../generators/mag-pouch/inputs.js';
import { resolveMagPouch, hasRemovableLid, toRemovableLidParams } from '../../../generators/mag-pouch/resolve.js';
import { removableLidGeometry } from '../../../lib/pouch-engine/components/removableLid.js';
import { NumericField, displayNumber } from '../../shared/fields/NumericField.js';

interface Props {
  inputs: MagPouchInputs;
  errors: Record<string, string>;
  onChange: (changes: Partial<MagPouchInputs>) => void;
}

const RETENTION_OPTIONS: { value: RetentionStyle; label: string; description: string }[] = [
  { value: 'flap_velcro', label: 'Lid + Velcro', description: 'Lid cut integral with the back folds over the mag; hook on the lid, loop on the face.' },
  { value: 'flap_snap', label: 'Lid + snap', description: 'Integral lid with a Line 24 snap per cell.' },
  { value: 'flap_fastex', label: 'Lid + side-release buckle', description: 'Integral lid with a 1" buckle per cell.' },
  { value: 'open_top_bungee', label: 'Open top + bungee', description: 'Bungee over the mag top with a pull tab. Caliber-committed.' },
  { value: 'velcro_dot', label: 'Open top + Velcro dot', description: 'Loop on both interior walls; 1" hook square on one face of the mag.' },
  { value: 'kydex_wedge', label: 'Open top + Kydex wedge', description: 'Loop on both interior walls; bought wedge keyed to the platform.' },
  { value: 'none', label: 'Open top, friction only', description: 'Cell depth does the holding.' },
];

/** The four removable-lid inputs, all cleared together when the lid goes back to sewn or stops being legal. */
export const CLEAR_REMOVABLE_LID: Partial<MagPouchInputs> = {
  lid_style: undefined,
  lid_front_closure: undefined,
  lid_root_hook: undefined,
  lid_root_travel: undefined,
};

const SELECT_CLASS = 'flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function RetentionSection({ inputs, errors, onChange }: Props) {
  const hasFlapClosure = inputs.retention.startsWith('flap_');
  const hasVelcro = inputs.retention === 'flap_velcro';
  const current = RETENTION_OPTIONS.find((o) => o.value === inputs.retention);
  const twoDeep = inputs.construction === 'pleated_card' && (inputs.cells_deep ?? 1) === 2;
  const showLidStyle = inputs.construction === 'pleated_card' && hasVelcro;
  const removable = showLidStyle && inputs.lid_style === 'removable';
  const shockCord = removable && inputs.lid_front_closure === 'bungee';

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <label htmlFor="retention-style" className="text-xs font-medium">
          Retention style
        </label>
        <select
          id="retention-style"
          className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={inputs.retention}
          onChange={e => {
            const next = e.target.value as RetentionStyle;
            onChange(next === 'flap_velcro' ? { retention: next } : { retention: next, ...CLEAR_REMOVABLE_LID });
          }}
        >
          {RETENTION_OPTIONS.map(opt => (
            <option
              key={opt.value}
              value={opt.value}
              disabled={twoDeep && !TWO_DEEP_RETENTION.has(opt.value)}
            >
              {opt.label}
            </option>
          ))}
        </select>
        {current && <p className="text-xs text-muted-foreground">{current.description}</p>}
        {twoDeep && <p className="text-xs text-muted-foreground">Two-deep cells take a lid, bungee, Velcro-dot or no retention.</p>}
        {errors['retention'] && <p className="text-xs text-destructive">{errors['retention']}</p>}
      </div>

      {!showLidStyle && errors['lid_style'] && (
        <p className="text-xs text-destructive" data-testid="lid-style-error">{errors['lid_style']}</p>
      )}

      {showLidStyle && (
        <div className="space-y-1">
          <label htmlFor="lid-style" className="text-xs font-medium">Lid style</label>
          <select
            id="lid-style"
            className={SELECT_CLASS}
            value={inputs.lid_style ?? 'sewn'}
            // The removable lid's front loop defaults to hook + travel, so a stored sewn-lid loop length is dropped.
            onChange={e => onChange(e.target.value === 'removable' ? { lid_style: 'removable', loop_length: undefined } : { ...CLEAR_REMOVABLE_LID })}
            aria-invalid={errors['lid_style'] ? true : undefined}
          >
            <option value="sewn">Sewn to the back (one piece)</option>
            <option value="removable">Removable (Velcro root)</option>
          </select>
          {removable && (
            <p className="text-xs text-muted-foreground">
              One separate lid across all cells. The back stands taller (hook + travel above the cell tops) and carries one loop field across its inside; the lid's root hook strip rides on it, so one lid fits short and long magazines.
            </p>
          )}
          {errors['lid_style'] && <p className="text-xs text-destructive">{errors['lid_style']}</p>}
        </div>
      )}

      {removable && (
        <>
          <div className="space-y-1">
            <label htmlFor="lid-front-closure" className="text-xs font-medium">Lid front closure</label>
            <select
              id="lid-front-closure"
              className={SELECT_CLASS}
              value={inputs.lid_front_closure ?? 'velcro'}
              onChange={e => onChange({ lid_front_closure: e.target.value as 'velcro' | 'bungee' })}
            >
              <option value="velcro">Velcro</option>
              <option value="bungee">Shock cord</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <NumericField
              id="lid-root-hook"
              label="Root hook strip (in)"
              value={inputs.lid_root_hook ?? DEFAULT_LID_ROOT_HOOK_IN}
              onChange={v => onChange({ lid_root_hook: v })}
              error={errors['lid_root_hook']}
              step={0.25}
              min={1}
              max={6}
              help={`Height of the hook strip across the underside of the lid root. ${DEFAULT_LID_ROOT_HOOK_IN}" of purchase (vault: .308 compatibility synthesis).`}
            />
            <NumericField
              id="lid-root-travel"
              label="Lid travel (in)"
              value={inputs.lid_root_travel ?? DEFAULT_LID_ROOT_TRAVEL_IN}
              onChange={v => onChange({ lid_root_travel: v })}
              error={errors['lid_root_travel']}
              step={0.25}
              min={0}
              max={6}
              help={`Loop field = hook + travel: a ${DEFAULT_LID_ROOT_HOOK_IN + DEFAULT_LID_ROOT_TRAVEL_IN}" field for ${DEFAULT_LID_ROOT_TRAVEL_IN}" of travel (vault: LBV Rallyman pouch). The back grows by the same amount.`}
            />
          </div>
        </>
      )}

      {hasFlapClosure && (
        <>
          <div className="space-y-1">
            <label htmlFor="closure-overlap" className="text-xs font-medium">
              Closure reach down the face (in)
            </label>
            <input
              id="closure-overlap"
              type="number"
              step="0.25"
              min="0"
              className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={inputs.closure_overlap ?? DEFAULT_CLOSURE_OVERLAP_IN}
              onChange={e => onChange({ closure_overlap: parseFloat(e.target.value) })}
              aria-invalid={errors['closure_overlap'] ? true : undefined}
              aria-describedby={`${errors['closure_overlap'] ? 'closure-overlap-error ' : ''}closure-overlap-help`}
            />
            <p id="closure-overlap-help" className="text-xs text-muted-foreground">
              How far the lid comes down the face after wrapping the mag top. {removable ? 'Lid length = root hook + depth across the top + exposed magazine + this + the pull channel.' : twoDeep ? 'Lid length = rest of the exposed magazine + stack depth + exposed magazine + this + the pull channel.' : 'Lid length = exposed mag + cell depth + this.'}
            </p>
            {errors['closure_overlap'] && (
              <p id="closure-overlap-error" className="text-xs text-destructive">{errors['closure_overlap']}</p>
            )}
          </div>

          {!removable && (
            <div className="space-y-1">
              <label htmlFor="flap-length" className="text-xs font-medium">
                Lid length (in) — optional override
              </label>
              <input
                id="flap-length"
                type="number"
                step="0.25"
                min="0.1"
                className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={inputs.flap_length ?? ''}
                placeholder="Derived from coverage + reach"
                onChange={e => {
                  const v = e.target.value === '' ? undefined : parseFloat(e.target.value);
                  onChange({ flap_length: v });
                }}
                aria-invalid={errors['flap_length'] ? true : undefined}
                aria-describedby={errors['flap_length'] ? 'flap-length-error' : undefined}
              />
              {errors['flap_length'] && (
                <p id="flap-length-error" className="text-xs text-destructive">{errors['flap_length']}</p>
              )}
            </div>
          )}
        </>
      )}

      {hasVelcro && !shockCord && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="hook-length" className="text-xs font-medium">
              Hook length (in)
            </label>
            <input
              id="hook-length"
              type="number"
              step="0.25"
              min="0"
              className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={inputs.hook_length ?? DEFAULT_HOOK_LENGTH_IN}
              onChange={e => onChange({ hook_length: parseFloat(e.target.value) })}
              aria-invalid={errors['hook_length'] ? true : undefined}
              aria-describedby={errors['hook_length'] ? 'hook-length-error' : undefined}
            />
            {errors['hook_length'] && (
              <p id="hook-length-error" className="text-xs text-destructive">{errors['hook_length']}</p>
            )}
          </div>
          <div className="space-y-1">
            <label htmlFor="loop-length" className="text-xs font-medium">
              Loop length (in)
            </label>
            <input
              id="loop-length"
              type="number"
              step="0.25"
              min="0"
              className="flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={inputs.loop_length ?? (removable ? '' : DEFAULT_LOOP_LENGTH_IN)}
              placeholder={removable ? `${displayNumber(defaultLoopIn(inputs))} default` : undefined}
              onChange={e => onChange({ loop_length: e.target.value === '' ? undefined : parseFloat(e.target.value) })}
              aria-invalid={errors['loop_length'] ? true : undefined}
              aria-describedby={`${errors['loop_length'] ? 'loop-length-error ' : ''}loop-length-help`}
            />
            <p id="loop-length-help" className="text-xs text-muted-foreground">
              {removable
                ? 'Default is hook + travel (the lid tip moves with its root), capped by the pouch front height.'
                : 'Loop = hook + travel.'}
            </p>
            {errors['loop_length'] && (
              <p id="loop-length-error" className="text-xs text-destructive">{errors['loop_length']}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** The front loop the lid actually gets with no entered length: hook + travel, cut down to the pouch front. */
function defaultLoopIn(inputs: MagPouchInputs): number {
  const uncapped = (inputs.hook_length ?? DEFAULT_HOOK_LENGTH_IN) + (inputs.lid_root_travel ?? DEFAULT_LID_ROOT_TRAVEL_IN);
  try {
    const r = resolveMagPouch({ ...inputs, loop_length: undefined });
    return hasRemovableLid(r) ? removableLidGeometry(toRemovableLidParams(r)).frontLoop / 25.4 : uncapped;
  } catch {
    return uncapped;
  }
}
