import { useState } from 'react';
import { NumericField } from '../shared/fields/index.js';
import { cordLoop, patchSize, type CalculatorId } from '../../lib/reference/index.js';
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

function Patch() {
  const [damage, setDamage] = useState<number | undefined>(2);
  const p = patchSize(damage ?? NaN);
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <NumericField id="ref-patch-damage" label="Damage, longest side (in)" value={damage} step={0.25} onChange={setDamage} />
      </div>
      {ok(damage) ? <Result>Cut a <strong>{r2(p.cut)}&quot; square</strong> for a {r2(p.finished)}&quot; finished patch.</Result> : <Invalid />}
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

export function Calculator({ id }: { id: CalculatorId }) {
  return (
    <section aria-label="Calculator" className="rounded-lg border border-border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">Work it out</h3>
      {id === 'strap-length' ? <StrapLength /> : id === 'patch' ? <Patch /> : <CordLoop />}
    </section>
  );
}
