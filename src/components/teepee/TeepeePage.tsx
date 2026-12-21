import { useMemo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { WarningsPanel } from '../shared/WarningsPanel.js';
import { DerivedNumbers, type DerivedRow } from '../shared/warnings/DerivedNumbers.js';
import { downloadTextFile } from '../../utils/download.js';
import { useTeepeeCalculator } from '../../state/useTeepeeCalculator.js';
import {
  MM_PER_FT,
  computeTeepee,
  cutDiagramSvg,
  formatAngle,
  formatArea,
  formatLength,
  forwardInputsFor,
  markingSteps,
  type TarpOption,
  type TeepeeModel,
  type TeepeeUnits,
} from '../../lib/teepee/index.js';
import { TeepeeSettingsPanel } from './TeepeeSettingsPanel.js';
import { TeepeeScene } from './TeepeeScene.js';

function ResultCard({ id, label, value }: { id: string; label: string; value: ReactNode }) {
  return (
    <div data-testid={id} className="rounded-lg border border-border bg-card p-3">
      <span className="block text-[11px] text-muted-foreground">{label}</span>
      <span className="block text-sm font-semibold">{value}</span>
    </div>
  );
}

/** Big lengths in the display system; anything under a foot reads better in the small unit. */
const mixed = (mm: number, units: TeepeeUnits) => formatLength(mm, units, mm >= MM_PER_FT ? 'big' : 'small');

function fabricTotal(mm: number, units: TeepeeUnits): string {
  return units === 'ft' ? `${(mm / 914.4).toFixed(1)} yd` : `${(mm / 1000).toFixed(2)} m`;
}

function PlanBlock({ model, apply }: { model: TeepeeModel; apply: (o: TarpOption) => void }) {
  const plan = model.reverse;
  if (!plan) return null;
  const units = model.inputs.units;
  const big = (mm: number) => formatLength(mm, units, 'big');
  const optionRow = (o: TarpOption, text: string) => (
    <li key={`${o.count}-${o.tarp.id}-${o.joinEdge}`} className="flex flex-wrap items-center gap-2">
      <span>{text}</span>
      <span className="text-muted-foreground">spare radius {formatLength(o.spareRadius, units, 'small')}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-6 px-2 text-xs"
        aria-label={o.count > 1 ? `Use this tarp: ${o.count} × ${o.tarp.label}` : `Use this tarp: ${o.tarp.label}`}
        onClick={() => apply(o)}
      >
        Use this tarp
      </Button>
    </li>
  );
  return (
    <div data-testid="teepee-plan" className="space-y-3 rounded-lg border border-border p-4 text-sm">
      <h2 className="text-base font-semibold">What to buy</h2>
      <p>Minimum sheet: {big(plan.minTarp.short)} × {big(plan.minTarp.long)}</p>
      <div className="space-y-1">
        <h3 className="text-xs font-semibold">Standard tarps that fit</h3>
        {plan.singleTarps.length === 0
          ? <p className="text-muted-foreground">No standard tarp takes it in one piece.</p>
          : <ul className="space-y-1">{plan.singleTarps.map((o) => optionRow(o, o.tarp.label))}</ul>}
        {plan.nearMiss && (
          <p className="text-xs text-muted-foreground">
            {plan.nearMiss.tarp.label} is the closest smaller: it makes {big(plan.nearMiss.cone.diameter)} across and {big(plan.nearMiss.cone.height)} high.
          </p>
        )}
      </div>
      {plan.joinedTarps.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-xs font-semibold">Tarps sewn together</h3>
          <ul className="space-y-1">
            {plan.joinedTarps.map((o) => optionRow(o, `${o.count} tarps of ${o.tarp.label}, joined along the ${o.joinEdge} edges`))}
          </ul>
        </div>
      )}
      {plan.strips && (
        <p>
          {plan.strips.count} strips of {formatLength(model.inputs.fabric_width, units, 'small')} fabric, {plan.strips.direction}:{' '}
          {plan.strips.lengths.map((l) => big(l)).join(', ')}; {big(plan.strips.totalLength)} in all ({fabricTotal(plan.strips.totalLength, units)})
        </p>
      )}
      {plan.gores && (
        <p>
          {plan.gores.count} gores of {formatAngle(plan.gores.apexAngle)}: {big(plan.gores.cutWidth)} wide at the hem × {big(plan.gores.cutLength)} long, {big(plan.gores.totalLength)} of fabric
        </p>
      )}
    </div>
  );
}

export function TeepeePage() {
  const { inputs, update, reset } = useTeepeeCalculator();
  const result = useMemo(() => computeTeepee(inputs), [inputs]);
  const units = inputs.units;
  const model = result.ok ? result : null;
  const svg = useMemo(() => (model ? cutDiagramSvg(model) : ''), [model]);
  const steps = useMemo(() => (model ? markingSteps(model) : []), [model]);

  const big = (mm: number) => formatLength(mm, units, 'big');

  let results: ReactNode;
  if (!result.ok) {
    results = <WarningsPanel warnings={result.errors} title="Fix these first" />;
  } else {
    const m = result;
    const cut = formatAngle(m.cone.cutAngle);
    const eff = formatAngle(m.cone.effectiveAngle);
    const rows: DerivedRow[] = [
      { label: 'Door wedge angle', value: formatAngle(m.door.wedgeAngle) },
      { label: 'Door top, from the apex along the edge', value: big(m.door.topFromApex) },
      { label: 'Door width at the top', value: big(m.door.topWidth) },
    ];
    if (m.jack) {
      if (!m.jack.throughApex) {
        rows.push(
          { label: 'Stove jack height above the floor', value: big(m.jack.height) },
          { label: 'Stove jack distance from the apex', value: big(m.jack.slantFromApex) },
          { label: 'Stove jack hole size', value: `${formatLength(m.jack.holeMinor, units, 'small')} × ${formatLength(m.jack.holeMajor, units, 'small')}` },
        );
      }
      rows.push({
        label: 'Stove jack patch size',
        value: m.jack.throughApex ? 'leaves through the apex' : `${formatLength(m.jack.patchSize, units, 'small')} square`,
      });
    }
    results = (
      <>
        <div data-testid="teepee-results" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <ResultCard id="result-diameter" label="Floor diameter" value={big(m.cone.diameter)} />
          <ResultCard id="result-height" label="Height" value={big(m.cone.height)} />
          <ResultCard id="result-wall-angle" label="Wall angle" value={formatAngle(m.cone.wallAngle)} />
          <ResultCard id="result-floor-area" label="Floor area" value={formatArea(m.cone.floorArea, units)} />
          <ResultCard id="result-radius" label="String radius" value={big(m.cone.cutRadius)} />
          <ResultCard id="result-sector" label="Sector angle" value={cut === eff ? cut : `${cut} cut, ${eff} after overlap`} />
          <ResultCard id="result-pole" label="Pole" value={big(m.poleLength)} />
          <ResultCard id="result-standing" label="Standing circle" value={m.fit.standingRadius > 0 ? big(2 * m.fit.standingRadius) : 'none'} />
        </div>

        <PlanBlock model={m} apply={(o) => update(forwardInputsFor(inputs, o, m.cone.cutAngle))} />

        <div className="grid gap-4 xl:grid-cols-2">
          <div className="space-y-2">
            <h2 className="text-base font-semibold">Cut diagram</h2>
            <div
              data-testid="teepee-diagram"
              className="max-w-3xl rounded-lg border border-border bg-white p-2 [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
            <Button type="button" variant="outline" size="sm" onClick={() => downloadTextFile('teepee-cut-diagram.svg', svg, 'image/svg+xml')}>
              Download diagram (SVG)
            </Button>
          </div>
          <div className="space-y-2">
            <h2 className="text-base font-semibold">In the tent</h2>
            <TeepeeScene model={m} />
          </div>
        </div>

        <WarningsPanel warnings={m.warnings} />

        <div className="space-y-2">
          <h2 className="text-base font-semibold">Marking out</h2>
          <ol data-testid="teepee-steps" className="list-decimal space-y-1 pl-5 text-sm">
            {steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold">Leftovers</h2>
          {m.leftovers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing left over worth keeping.</p>
          ) : (
            <table data-testid="teepee-leftovers" className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-1 pr-3 font-medium">Piece</th>
                  <th className="py-1 pr-3 font-medium">Count</th>
                  <th className="py-1 pr-3 font-medium">Size</th>
                  <th className="py-1 pr-3 font-medium">Area</th>
                  <th className="py-1 font-medium">Use</th>
                </tr>
              </thead>
              <tbody>
                {m.leftovers.map((l) => (
                  <tr key={l.id} className="border-b border-border/50 align-top">
                    <td className="py-1 pr-3">{l.label}</td>
                    <td className="py-1 pr-3">{l.count}</td>
                    <td className="py-1 pr-3">{l.id === 'corners' ? 'within ' : ''}{mixed(l.width, units)} × {mixed(l.length, units)}</td>
                    <td className="py-1 pr-3">{formatArea(l.area, units)}</td>
                    <td className="py-1">{l.use}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <DerivedNumbers rows={rows} />
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 p-4 md:p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Teepee calculator</h1>
        <p className="text-sm text-muted-foreground">
          Plan a hot-tent tipi from a tarp, or find the tarp a tent needs, with the stove, a person and a cot drawn to scale.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <aside aria-label="Teepee settings">
          <TeepeeSettingsPanel inputs={inputs} model={result} update={update} reset={reset} />
        </aside>
        <section aria-label="Results" className="min-w-0 space-y-6">{results}</section>
      </div>
    </div>
  );
}
