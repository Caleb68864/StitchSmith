import type { Step } from '../../lib/pattern-engine/instructions/Step.js';
import { TOPIC_BY_ID, stitchGuide, topicHref, topicsForStep } from '../../lib/reference/index.js';
import { useRememberedOpen } from './useRememberedOpen.js';

/** Above this many steps the list is longer than the rest of the sidebar put together. */
const LONG_LIST = 6;

interface Props {
  steps: Step[];
  /** Optional heading; defaults to "Construction steps". */
  title?: string;
}

/**
 * Renders an engine Step[] as a numbered, group-headed assembly guide.
 * Steps are presented in the order the generator emitted them; if every step
 * carries a `group`, sub-headings are rendered for each group. Groups are
 * grouped by first-occurrence order so the generator controls flow.
 */
export function ConstructionSteps({ steps, title = 'Construction steps' }: Props) {
  // A long list in a 300 px sidebar pushes everything else past the fold, so
  // it starts closed and remembers whichever way the user leaves it.
  const [open, setOpen] = useRememberedOpen('steps', steps.length <= LONG_LIST);
  if (steps.length === 0) {
    return (
      <div className="rounded border border-border p-3">
        <h3 className="text-xs font-semibold mb-1">{title}</h3>
        <p className="text-xs text-muted-foreground">No instructions available.</p>
      </div>
    );
  }

  // Bucket by group while preserving first-occurrence order.
  const groups: { name: string; items: Step[] }[] = [];
  const groupIndex = new Map<string, number>();
  for (const step of steps) {
    const key = step.group ?? '';
    const idx = groupIndex.get(key);
    if (idx === undefined) {
      groupIndex.set(key, groups.length);
      groups.push({ name: key, items: [step] });
    } else {
      groups[idx].items.push(step);
    }
  }
  // Link each topic once, at the first step that needs it: 20 identical links help nobody.
  const linked = new Set<string>();
  const linksFor = new Map(groups.flatMap((g) => g.items).map((s) => {
    const fresh = topicsForStep(s).filter((t) => !linked.has(t));
    fresh.forEach((t) => linked.add(t));
    return [s.id, fresh] as const;
  }));
  const guide = stitchGuide(steps);
  const hasNamedGroups = groups.some((g) => g.name !== '');

  return (
    <details
      className="rounded border border-border bg-card text-xs"
      open={open}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary className="cursor-pointer select-none px-3 py-2 font-semibold">
        {title} <span className="font-normal text-muted-foreground">({steps.length} step{steps.length === 1 ? '' : 's'})</span>
      </summary>
      <div className="px-3 pb-3 space-y-3">
        {groups.map((g, gi) => (
          <section key={g.name || `group-${gi}`} className="space-y-1.5">
            {hasNamedGroups && g.name && (
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide pt-1">
                {g.name}
              </h4>
            )}
            <ol className="space-y-2 list-decimal list-inside">
              {g.items.map((step) => (
                <li key={step.id} className="text-xs leading-snug">
                  <span className="font-medium text-foreground">{step.title}.</span>{' '}
                  <span className="text-muted-foreground">{step.body}</span>
                  {linksFor.get(step.id)?.map((t) => (
                    <a key={t} href={topicHref(t)} className="ml-1 underline whitespace-nowrap">How to: {TOPIC_BY_ID.get(t)!.title}</a>
                  ))}
                </li>
              ))}
            </ol>
          </section>
        ))}
        {guide.length > 0 && (
          <section aria-label="Stitch guide" className="border-t border-border pt-2 space-y-1.5">
            <h4 className="text-xs font-semibold">Stitch guide</h4>
            <ul className="space-y-1.5">
              {guide.map((r) => (
                <li key={r.id} className="leading-snug">
                  <a href={topicHref(r.topic)} className="font-medium underline">{r.join}</a>
                  <span className="text-muted-foreground">: {r.stitch}. Stitches per inch: {r.spi}. {r.note}</span>
                </li>
              ))}
            </ul>
            <p className="text-muted-foreground">Starting points from the FAA rigger handbook for nylon gear. The small tack is an Army clothing figure. Your machine and a scrap test decide.</p>
          </section>
        )}
      </div>
    </details>
  );
}
