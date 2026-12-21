import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import {
  computeTeepee,
  cutDiagramSvg,
  formatAngle,
  formatArea,
  formatLength,
  type TarpGoalOption,
  type TeepeeInputs,
} from '../../lib/teepee/index.js';

interface Props {
  options: TarpGoalOption[];
  /** The inputs the page computes with (goal-derived mode and tarp count already applied). */
  inputs: TeepeeInputs;
  onUse: (angle: number) => void;
}

const SAME_ANGLE = 1e-6;

/** The three ways to cut one tarp, side by side, with a thumbnail of each cut. */
export function TarpOptionCards({ options, inputs, onUse }: Props) {
  const { units } = inputs;
  const thumbs = useMemo(
    () => options.map((o) => {
      if (o.angle === null) return null;
      const m = computeTeepee({ ...inputs, sector_angle: o.angle });
      return m.ok ? cutDiagramSvg(m, { compact: true }) : null;
    }),
    [options, inputs],
  );

  return (
    <div data-testid="tarp-options" className="grid gap-4 md:grid-cols-3">
      {options.map((o, i) => {
        const selected = o.angle !== null && Math.abs(o.angle - inputs.sector_angle) < SAME_ANGLE;
        const thumb = thumbs[i];
        return (
          <div
            key={o.id}
            data-testid={`option-${o.id}`}
            data-selected={selected ? 'true' : 'false'}
            className={`flex flex-col gap-3 rounded-xl border bg-card p-4 ${selected ? 'border-primary ring-2 ring-primary' : 'border-border'}`}
          >
            <div>
              <h3 className="text-lg font-semibold">{o.title}</h3>
              <p className="text-xs text-muted-foreground">{o.note}</p>
            </div>
            {o.angle === null || o.cone === null ? (
              <p className="flex-1 text-sm text-muted-foreground">
                {o.id === 'standing' && inputs.tarp_width > 0 && inputs.tarp_length > 0
                  ? `This tarp is too small to stand in at ${formatLength(inputs.person_height, units, 'big')}.`
                  : 'Enter a tarp size.'}
              </p>
            ) : (
              <>
                {thumb && (
                  <div
                    aria-hidden="true"
                    className="mx-auto w-full max-w-[200px] rounded-md border border-border bg-white p-1 [&>svg]:h-auto [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: thumb }}
                  />
                )}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <dt className="text-muted-foreground">Cut angle</dt>
                  <dd data-field="angle" className="font-semibold">{formatAngle(o.angle)}</dd>
                  <dt className="text-muted-foreground">Floor diameter</dt>
                  <dd data-field="diameter" className="font-semibold">{formatLength(o.cone.diameter, units, 'big')}</dd>
                  <dt className="text-muted-foreground">Height</dt>
                  <dd data-field="height" className="font-semibold">{formatLength(o.cone.height, units, 'big')}</dd>
                  <dt className="text-muted-foreground">Floor area</dt>
                  <dd data-field="area" className="font-semibold">{formatArea(o.cone.floorArea, units)}</dd>
                  <dt className="text-muted-foreground">Tarp left over</dt>
                  <dd data-field="waste" className="font-semibold">{o.wastePercent === null ? 'n/a' : `${o.wastePercent.toFixed(1)} %`}</dd>
                </dl>
              </>
            )}
            <Button
              type="button"
              size="sm"
              variant={selected ? 'secondary' : 'default'}
              aria-label={`Use this: ${o.title}`}
              aria-pressed={selected}
              disabled={o.angle === null}
              onClick={() => o.angle !== null && onUse(o.angle)}
            >
              {selected ? 'Showing' : 'Use this'}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
