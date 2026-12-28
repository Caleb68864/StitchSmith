import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { WarningsPanel } from '../shared/WarningsPanel.js';
import { DerivedNumbers, type DerivedRow } from '../shared/warnings/DerivedNumbers.js';
import { downloadTextFile } from '../../utils/download.js';
import { useTeepeeCalculator } from '../../state/useTeepeeCalculator.js';
import { useSavedTarps } from '../../state/useSavedTarps.js';
import {
  MM_PER_FT,
  computeTeepee,
  cutDiagramSvg,
  formatAngle,
  formatArea,
  formatLength,
  checkSavedTarp,
  forwardInputsFor,
  joinSheets,
  markingSteps,
  tarpGoalOptions,
  type SavedTarp,
  type TarpOption,
  type TeepeeGoal,
  type TeepeeInputs,
  type TeepeeModel,
  type TeepeeUnits,
} from '../../lib/teepee/index.js';
import { TeepeeSettingsPanel } from './TeepeeSettingsPanel.js';
import { TeepeeScene } from './TeepeeScene.js';
import { GOALS, GoalPicker } from './GoalPicker.js';
import { MyTarpsPanel } from './MyTarpsPanel.js';
import { TarpOptionCards } from './TarpOptionCards.js';
import { isTeepeeHash, readGoalFromHash, writeGoalToHash } from './goalHash.js';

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

function savedTarpOption(t: SavedTarp): TarpOption {
  return {
    tarp: { id: t.id, label: t.label, system: 'us', width: t.width, length: t.length },
    count: 1,
    joinEdge: null,
    sheetShort: t.width,
    sheetLong: t.length,
    maxCutRadius: 0,
    spareRadius: 0,
    area: t.width * t.length,
  };
}

/** One line per saved tarp: whether it takes the planned sector, and by how much it falls short if not. */
function SavedTarpChecks({ model, tarps, apply }: { model: TeepeeModel; tarps: SavedTarp[]; apply: (o: TarpOption) => void }) {
  const units = model.inputs.units;
  if (tarps.length === 0) {
    return <p className="text-xs text-muted-foreground">Save a tarp under My tarps to check it here.</p>;
  }
  return (
    <ul data-testid="saved-tarp-checks" className="space-y-1">
      {tarps.map((t) => {
        const c = checkSavedTarp(t, model.cone.cutRadius, model.cone.cutAngle);
        const parts: string[] = [];
        if (c.shortLong > 0.01) parts.push(`${formatLength(c.shortLong, units, 'small')} on the long side`);
        if (c.shortShort > 0.01) parts.push(`${formatLength(c.shortShort, units, 'small')} on the short side`);
        const text = c.fits
          ? `${t.label}: works, ${c.sparePercent.toFixed(1)} % spare`
          : `${t.label}: too small by ${parts.length > 0 ? parts.join(' and ') : 'a hair'}`;
        return (
          <li key={t.id} className="flex flex-wrap items-center gap-2">
            <span>{text}</span>
            {c.fits && (
              <Button type="button" variant="outline" size="sm" className="h-6 px-2 text-xs" aria-label={`Use this tarp: ${t.label}`} onClick={() => apply(savedTarpOption(t))}>
                Use this tarp
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function PlanBlock({ model, apply, savedTarps }: { model: TeepeeModel; apply: (o: TarpOption) => void; savedTarps: SavedTarp[] }) {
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
      <div className="space-y-1">
        <h3 className="text-xs font-semibold">Your tarps</h3>
        <SavedTarpChecks model={model} tarps={savedTarps} apply={apply} />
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
  const { inputs, goal, update, setGoal, reset } = useTeepeeCalculator();
  const saved = useSavedTarps();
  const units = inputs.units;

  // The goal fixes the mode (and a single tarp for "most"), so the page never shows the two disagreeing.
  const effective = useMemo<TeepeeInputs>(
    () => ({
      ...inputs,
      mode: goal === 'size' ? 'reverse' : 'forward',
      tarp_count: goal === 'most' ? 1 : inputs.tarp_count,
      cut_radius: goal === 'most' ? 0 : inputs.cut_radius,
    }),
    [inputs, goal],
  );
  const result = useMemo(() => (goal ? computeTeepee(effective) : null), [goal, effective]);
  const model = result && result.ok ? result : null;
  const svg = useMemo(() => (model ? cutDiagramSvg(model) : ''), [model]);
  const steps = useMemo(() => (model ? markingSteps(model) : []), [model]);

  // The tarp options for goal `most`: one tarp, whatever the other inputs say.
  const { long, short } = joinSheets(effective.tarp_width, effective.tarp_length, 1, 'long', 0);
  const { hem, overlap, apex_cut, person_height } = effective;
  const options = useMemo(
    () => tarpGoalOptions(long, short, { hem, overlap, apexCut: apex_cut }, person_height),
    [long, short, hem, overlap, apex_cut, person_height],
  );

  // The hash is the source of truth while the page is open: a goal in it wins over the stored one.
  useEffect(() => {
    const fromHash = readGoalFromHash(window.location.hash);
    if (fromHash) setGoal(fromHash);
    else if (goal) writeGoalToHash(goal);
    const onHashChange = () => {
      if (!isTeepeeHash(window.location.hash)) return;
      const next = readGoalFromHash(window.location.hash);
      setGoal(next);
      // A hand-edited `?goal=bogus` shows the picker; do not leave the bogus link in the address bar.
      if (!next) writeGoalToHash(null);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
    // Mount only: later goal changes go through chooseGoal, which writes the hash itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chooseGoal = useCallback((next: TeepeeGoal | null) => {
    setGoal(next);
    writeGoalToHash(next);
  }, [setGoal]);

  const big = (mm: number) => formatLength(mm, units, 'big');

  let results: ReactNode;
  if (!result) {
    results = null;
  } else if (!result.ok) {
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

        <PlanBlock
          model={m}
          savedTarps={saved.tarps}
          apply={(o) => {
            // Both are functional updates, so the goal patch (mode only) lands after the tarp and cannot undo it.
            update(forwardInputsFor(effective, o, m.cone.cutAngle, m.cone.cutRadius));
            chooseGoal('angle');
          }}
        />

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

  const goalInfo = GOALS.find((g) => g.id === goal);
  const selectedOption = options.find((o) => o.angle !== null && Math.abs(o.angle - effective.sector_angle) < 1e-6);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 p-4 md:p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Teepee calculator</h1>
        <p className="text-sm text-muted-foreground">
          Plan a hot-tent tipi from a tarp, or find the tarp a tent needs, with the stove, a person and a cot drawn to scale.
        </p>
      </div>
      {!goal || !goalInfo ? (
        <div data-testid="goal-picker" className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">What do you want to do?</h2>
            <p className="text-sm text-muted-foreground">Pick a starting point. You can change it any time.</p>
          </div>
          <GoalPicker onPick={chooseGoal} />
          <section className="max-w-md space-y-2 rounded-lg border border-border p-4">
            <h2 className="text-base font-semibold">My tarps</h2>
            <MyTarpsPanel tarps={saved.tarps} units={units} add={saved.add} remove={saved.remove} />
          </section>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span data-testid="goal-line" className="font-medium">Goal: {goalInfo.title}</span>
            <Button type="button" variant="link" className="h-auto p-0 text-sm" data-testid="change-goal" onClick={() => chooseGoal(null)}>
              change goal
            </Button>
          </div>
          <div className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
            <aside aria-label="Teepee settings">
              <TeepeeSettingsPanel goal={goal} inputs={effective} savedTarps={saved} model={result!} update={update} reset={reset} />
            </aside>
            <section aria-label="Results" className="min-w-0 space-y-6">
              {goal === 'most' && (
                <div className="space-y-3">
                  <TarpOptionCards options={options} inputs={effective} onUse={(angle) => update({ sector_angle: angle })} />
                  <p data-testid="showing-line" className="text-sm">
                    {selectedOption
                      ? `Showing: ${selectedOption.title} (${formatAngle(effective.sector_angle)}).`
                      : `Showing the ${formatAngle(effective.sector_angle)} cut. Pick an option above to load it.`}
                  </p>
                </div>
              )}
              {results}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
