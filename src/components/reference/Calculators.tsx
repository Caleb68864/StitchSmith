import { useState } from 'react';
import { NumericField, SelectField } from '../shared/fields/index.js';
import { ARMY_NOTE, BUCKLE_TAB_EXTRA, BUCKLE_TAB_FOLDS, PATCH_RULES, SOURCES, buckleTabCut, citeLabel, cordLoop, inchFraction, patchFor, type BuckleTabFold, type CalculatorId, type PatchFabric } from '../../lib/reference/index.js';
import { strapCutLength, stopFoldTakeUp } from '../../lib/strap-engine/ends.js';

const IN = 25.4;
const r2 = (n: number) => String(Math.round(n * 100) / 100);
const ok = (...v: (number | undefined)[]) => v.every((n) => n !== undefined && Number.isFinite(n) && n >= 0);

function Result({ children }: { children: React.ReactNode }) {
  return <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm">{children}</p>;
}

const Invalid = () => <Result>Enter numbers of 0 or more.</Result>;

function StrapLength() {
  const [finished, setFinished] = useState<number | undefined>(20);
  const [folds, setFolds] = useState<number | undefined>(1);
  const [fold, setFold] = useState<number | undefined>(1.25);
  const [stops, setStops] = useState<number | undefined>(0);
  const [mark, setMark] = useState<number | undefined>(3.5);
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <NumericField id="ref-strap-finished" label="Finished length (in)" value={finished} step={0.25} onChange={setFinished} />
        <NumericField id="ref-strap-folds" label="Ends folded over hardware" value={folds} step={1} onChange={setFolds} />
        <NumericField id="ref-strap-fold" label="Fold per end (in)" value={fold} step={0.125} onChange={setFold} />
        <NumericField id="ref-strap-stops" label="Ends with a folded stop" value={stops} step={1} onChange={setStops} />
        <NumericField id="ref-strap-mark" label="Stop fold mark (in)" value={mark} step={0.25} onChange={setMark} />
      </div>
      {ok(finished, folds, fold, stops, mark)
        ? <Result>Cut <strong>{r2(strapCutLength({ finishedMm: finished! * IN, hardwareFolds: folds!, hardwareFoldMm: fold! * IN, stopEnds: stops!, stopMarkMm: mark! * IN }) / IN)}&quot;</strong>. Folds use {r2(folds! * fold!)}&quot; and stops use {r2(stops! * stopFoldTakeUp(mark!))}&quot;.</Result>
        : <Invalid />}
    </>
  );
}

const FABRIC_OPTIONS = (Object.values(PATCH_RULES)).map((r) => ({ value: r.fabric, label: r.label }));

function Patch() {
  const [fabric, setFabric] = useState<PatchFabric>('nylon');
  const [width, setWidth] = useState<number | undefined>(2);
  const [height, setHeight] = useState<number | undefined>(2);
  const rule = PATCH_RULES[fabric];
  const p = patchFor(fabric, width ?? NaN, height ?? NaN);
  const square = width === height;
  const size = (s: { width: number; height: number }) => `${r2(s.width)}" x ${r2(s.height)}"`;
  const where = rule.cites.map((c) => c.page).join(', ');
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <SelectField id="ref-patch-fabric" label="Fabric" value={fabric} options={FABRIC_OPTIONS} onChange={setFabric} />
        <NumericField id="ref-patch-width" label="Damage width (in)" value={width} step={0.25} onChange={setWidth} />
        <NumericField id="ref-patch-height" label="Damage height (in)" value={height} step={0.25} onChange={setHeight} />
      </div>
      {ok(width, height)
        ? (
          <Result>
            {square
              ? <>Cut {/^(8|11|18)(\D|$)/.test(r2(p.cut.width)) ? 'an' : 'a'} <strong>{r2(p.cut.width)}&quot; square</strong> for a {r2(p.finished.width)}&quot; finished patch.</>
              : <>Cut <strong>{size(p.cut)}</strong> for a {size(p.finished)} finished patch.</>}
            {' '}Turn {inchFraction(rule.turnUnderIn)} under on every edge{rule.stitchFromFold ? <> and stitch {rule.stitchFromFold} from the fold</> : null}.
          </Result>
        )
        : <Invalid />}
      <p className="text-xs text-muted-foreground" data-testid="patch-source">
        {rule.label} figures: {citeLabel(where, rule.cites[0].source)}.{SOURCES[rule.cites[0].source].army ? ` ${ARMY_NOTE}` : ''}
      </p>
    </>
  );
}

function CordLoop() {
  const [x, setX] = useState<number | undefined>(6);
  const c = cordLoop(x ?? NaN);
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <NumericField id="ref-cord-x" label="Finished length, eye to eye (in)" value={x} step={0.25} onChange={setX} />
      </div>
      {ok(x) ? <Result>Cut <strong>{r2(c.cut)}&quot;</strong>. Mark {r2(c.tail)}&quot; from each end.</Result> : <Invalid />}
    </>
  );
}

const FOLD_OPTIONS = BUCKLE_TAB_FOLDS.map((f) => ({ value: String(f.fold), label: `Type ${f.fold}: ${f.cut}` }));

function BuckleTab() {
  const [finished, setFinished] = useState<number | undefined>(2);
  const [fold, setFold] = useState<BuckleTabFold>(1);
  const [extra, setExtra] = useState<number | undefined>(BUCKLE_TAB_EXTRA.ours);
  const [quantity, setQuantity] = useState<number | undefined>(1);
  const cut = buckleTabCut(finished ?? NaN, fold, extra ?? NaN, quantity ?? NaN);
  const about = BUCKLE_TAB_FOLDS.find((f) => f.fold === fold)!.result;
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <NumericField id="ref-tab-finished" label="Finished tab length L (in)" value={finished} step={0.25} onChange={setFinished} />
        <SelectField id="ref-tab-fold" label="Fold type" value={String(fold)} options={FOLD_OPTIONS} onChange={(v) => setFold(Number(v) as BuckleTabFold)} help={`${about}.`} />
        <NumericField id="ref-tab-extra" label="Overlap, type 3 only (in)" value={extra} step={0.125} min={BUCKLE_TAB_EXTRA.min} max={BUCKLE_TAB_EXTRA.max} disabled={fold !== 3} onChange={setExtra} help={'The manual gives 1" to 2". 1 1/2" is our midpoint.'} />
        <NumericField id="ref-tab-quantity" label="How many tabs" value={quantity} step={1} min={1} onChange={setQuantity} />
      </div>
      {typeof cut === 'string'
        ? <Result>{cut}</Result>
        : (
          <Result>
            Cut <strong>{r2(cut.each)}&quot;</strong> each{cut.min !== cut.max && <> (the manual allows {r2(cut.min)}&quot; to {r2(cut.max)}&quot;)</>}. {quantity} {quantity === 1 ? 'tab takes' : 'tabs take'} {r2(cut.total)}&quot; of webbing.
          </Result>
        )}
    </>
  );
}

export function Calculator({ id }: { id: CalculatorId }) {
  return (
    <section aria-label="Calculator" className="rounded-lg border border-border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">Work it out</h3>
      {id === 'strap-length' ? <StrapLength /> : id === 'patch' ? <Patch /> : id === 'buckle-tab' ? <BuckleTab /> : <CordLoop />}
    </section>
  );
}
