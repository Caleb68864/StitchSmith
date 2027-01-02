import { useState } from 'react';
import { ARMY_NOTE, SOURCES, citeLabel, topicHref } from '../../lib/reference/index.js';
import {
  LEARN_GAPS, LEARN_NEXT, LEARN_NOT_OFFICIAL, LEARN_ORDER_NOTE, LEARN_SAFETY, LEARN_SOURCE, LEARN_STEPS, LEARN_WHO_NOTE,
  loadTicks, saveTicks, stepDone, tickKey, type LearnStep,
} from '../../lib/learn/index.js';

const COURSE = SOURCES[LEARN_SOURCE];

function Step({ step, ticks, onTick }: { step: LearnStep; ticks: ReadonlySet<string>; onTick: (key: string, on: boolean) => void }) {
  const done = stepDone(step, ticks);
  const headingId = `learn-${step.id}`;
  return (
    <section
      aria-labelledby={headingId}
      data-testid={`learn-step-${step.n}`}
      className="learn-step rounded-lg border border-border bg-card p-4 space-y-3 print:border-0 print:p-0 print:space-y-6"
    >
      <header className="space-y-1">
        <h2 id={headingId} className="text-lg font-semibold print:text-4xl">
          Step {step.n}. {step.title}
          {done && <span className="ml-2 rounded-sm border border-border px-1.5 py-0.5 text-xs font-medium align-middle print:hidden">Done</span>}
        </h2>
        <p className="text-xs text-muted-foreground print:text-base">
          Our suggestion for who: <span className="font-medium text-foreground">{step.who}</span>. Source: {citeLabel(step.page, LEARN_SOURCE)}.
        </p>
      </header>
      {step.term && <p className="text-sm print:text-xl">{step.term}</p>}
      <div className="space-y-1">
        <h3 className="text-sm font-semibold print:text-2xl">What to cut</h3>
        <p className="text-sm print:text-2xl">{step.cut}</p>
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold print:text-2xl">How to do it</h3>
        <ol className="list-decimal pl-5 space-y-1 text-sm print:text-2xl print:space-y-3 print:pl-8">
          {step.how.map((h) => <li key={h}>{h}</li>)}
        </ol>
        {step.note && <p className="text-sm text-muted-foreground print:text-xl">{step.note}</p>}
      </div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-semibold print:text-2xl">
          Pass check{' '}
          <span className="text-xs font-normal text-muted-foreground print:text-base">
            ({step.checksFrom === 'course' ? 'the course\'s check for every machine seam' : 'ours, from this step\'s measurements'})
          </span>
        </legend>
        {step.checks.map((c) => {
          const key = tickKey(step, c);
          const id = `tick-${key.replace(':', '-')}`;
          return (
            <div key={key} className="flex items-start gap-2 text-sm print:text-2xl print:gap-4">
              <input
                id={id}
                type="checkbox"
                checked={ticks.has(key)}
                onChange={(e) => onTick(key, e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 print:h-6 print:w-6 print:mt-1"
              />
              <label htmlFor={id}>
                {c.text}
                {c.page && <span className="text-xs text-muted-foreground print:text-base"> ({c.page})</span>}
                {c.id === 'lock' && <> <a className="underline text-xs print:hidden" href={topicHref('thread-tension')}>See the pictures</a></>}
              </label>
            </div>
          );
        })}
      </fieldset>
      {step.id === 'top-patch' && (
        <p className="text-sm print:hidden">For a real hole, size the patch with the <a className="underline" href={topicHref('patching')}>patch calculator</a>.</p>
      )}
      <p className="hidden print:block text-sm text-muted-foreground pt-4">
        StitchSmith practice piece {step.n} of {LEARN_STEPS.length}. Measurements from {COURSE.title}, {step.page}. Not an official Army course. An adult runs the iron and stays beside a child at the machine.
      </p>
    </section>
  );
}

export function LearnPage() {
  const [ticks, setTicks] = useState<Set<string>>(loadTicks);
  const [saved, setSaved] = useState(true);

  const update = (next: Set<string>) => {
    setTicks(next);
    setSaved(saveTicks(next));
  };
  const onTick = (key: string, on: boolean) => {
    const next = new Set(ticks);
    if (on) next.add(key); else next.delete(key);
    update(next);
  };
  const doneCount = LEARN_STEPS.filter((s) => stepDone(s, ticks)).length;

  return (
    <div className="learn-page mx-auto w-full max-w-3xl space-y-5">
      <div className="space-y-2 print:hidden">
        <h1 className="text-2xl font-bold tracking-tight">Learn to sew</h1>
        <p className="text-sm">
          Ten practice pieces, easiest first, for a beginner or for a parent teaching a child. Each one is a scrap you cut, sew and check. The measurements come from a 1976 US Army training course,{' '}
          <a className="underline" href={COURSE.url} target="_blank" rel="noreferrer">{COURSE.title}</a>, cited by page of the PDF.
        </p>
        <p className="text-sm">{LEARN_NOT_OFFICIAL}</p>
        <p className="rounded-md border border-border px-3 py-2 text-sm" data-testid="learn-safety">{LEARN_SAFETY}</p>
        <p className="text-xs text-muted-foreground">{ARMY_NOTE} {LEARN_WHO_NOTE}</p>
        <p className="text-xs text-muted-foreground">{LEARN_ORDER_NOTE}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <p role="status" className="text-sm font-medium" data-testid="learn-progress">{doneCount} of {LEARN_STEPS.length} steps done</p>
        <button type="button" onClick={() => update(new Set())} disabled={ticks.size === 0} className="h-8 rounded-md border border-input px-3 text-xs disabled:opacity-50">Reset ticks</button>
        <button type="button" onClick={() => window.print()} className="h-8 rounded-md border border-input px-3 text-xs">Print, one step per page</button>
        <a className="underline text-sm" href="#/reference">Sewing reference</a>
      </div>
      <p className="text-xs text-muted-foreground print:hidden">
        Ticks are kept in this browser only. Nothing is sent anywhere, and the page never asks for a name or an age.
        {!saved && <span data-testid="learn-unsaved"> This browser is blocking storage, so ticks will last only until you close the page.</span>}
      </p>

      <div className="learn-steps space-y-4 print:space-y-0">
        {LEARN_STEPS.map((s) => <Step key={s.id} step={s} ticks={ticks} onTick={onTick} />)}
      </div>

      <section aria-labelledby="learn-next" className="space-y-2 print:hidden">
        <h2 id="learn-next" className="text-lg font-semibold">After step 10: a real project</h2>
        <p className="text-sm">Our suggestion, not the course&apos;s. These StitchSmith patterns have the fewest pieces and steps:</p>
        <ul className="list-disc pl-5 space-y-1 text-sm">
          {LEARN_NEXT.map((n) => <li key={n.route}><a className="underline" href={`#/${n.route}`}>{n.title}</a>. {n.why}</li>)}
        </ul>
      </section>

      <section aria-labelledby="learn-gaps" className="rounded-md border border-border p-3 space-y-1 print:hidden">
        <h2 id="learn-gaps" className="text-sm font-semibold">What this page does not know</h2>
        {LEARN_GAPS.map((g) => <p key={g} className="text-sm text-muted-foreground">{g}</p>)}
      </section>
    </div>
  );
}
