import { useEffect, useMemo, useState } from 'react';
import { ARMY_NOTE, SAFETY_NOTE, SOURCES, TOPICS, TOPIC_BY_ID, citeLabel, searchTopics, sourcesForTopic, topicFromHash, topicHref, type RefPoint, type RefTopic, type TopicId } from '../../lib/reference/index.js';
import { Calculator } from './Calculators.js';
import { BoxXDiagram } from './BoxXDiagram.js';
import { ThreadTensionDiagrams } from './ThreadTensionDiagrams.js';

const currentTopic = (): TopicId | null => topicFromHash(window.location.hash);

function Cite({ p }: { p: RefPoint }) {
  const where = citeLabel(p.page ?? '', p.source);
  const label = p.basis === 'shop' ? 'build measurement' : p.basis === 'derived' ? `worked out from ${where}` : where;
  // A long source name may wrap on a phone; the short FAA form stays on one line as before.
  return <span className={`text-xs text-muted-foreground ${p.source ? '' : 'whitespace-nowrap'}`}> ({label})</span>;
}

function Topic({ topic }: { topic: RefTopic }) {
  const army = sourcesForTopic(topic).some((s) => s.army);
  return (
    <article aria-labelledby="topic-title" className="space-y-5 min-w-0">
      <header className="space-y-2">
        <h2 id="topic-title" className="scroll-mt-16 text-xl font-semibold">{topic.title}</h2>
        <p className="text-sm">{topic.summary}</p>
        {army && <p data-testid="army-note" className="rounded-md border border-border px-3 py-2 text-xs text-muted-foreground">{ARMY_NOTE}</p>}
      </header>
      {topic.calculator && <Calculator key={topic.id} id={topic.calculator} />}
      {topic.diagram === 'thread-tension' && <ThreadTensionDiagrams />}
      {topic.diagram === 'box-x' && <BoxXDiagram describedBy="procedure-steps" />}
      {topic.procedure && (
        <section aria-labelledby="procedure-title" className="space-y-2">
          <h3 id="procedure-title" className="text-sm font-semibold">{topic.procedure.title} <span className="text-xs font-normal text-muted-foreground">({citeLabel(topic.procedure.page, topic.procedure.source)})</span></h3>
          <ol id="procedure-steps" className="list-decimal pl-5 space-y-1 text-sm">
            {topic.procedure.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </section>
      )}
      <ul className="list-disc pl-5 space-y-2 text-sm">
        {topic.points.map((p) => <li key={p.text}>{p.text}<Cite p={p} /></li>)}
      </ul>
      {topic.tables?.map((t) => (
        <div key={t.caption} className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <caption className="text-left text-sm font-semibold pb-1">{t.caption}{t.page && <span className="text-xs font-normal text-muted-foreground"> ({citeLabel(t.page, t.source)})</span>}</caption>
            <thead>
              <tr>{[...t.columns, ...(t.rowCites ? ['Source'] : [])].map((c) => <th key={c} scope="col" className="text-left text-xs font-semibold border-b border-border py-1.5 pr-4">{c}</th>)}</tr>
            </thead>
            <tbody>
              {t.rows.map((r, ri) => (
                <tr key={r.join('|')}>
                  {r.map((c, i) => <td key={i} className="border-b border-border py-1.5 pr-4 align-top">{c}</td>)}
                  {t.rowCites && <td className="border-b border-border py-1.5 pr-4 align-top text-xs text-muted-foreground">{SOURCES[t.rowCites[ri].source].short}, {SOURCES[t.rowCites[ri].source].pagePrefix}{t.rowCites[ri].page}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {topic.related && (
        <p className="text-sm">
          See also:{' '}
          {topic.related.map((id, i) => (
            <span key={id}>{i > 0 && ', '}<a className="underline" href={topicHref(id)}>{TOPIC_BY_ID.get(id)!.title}</a></span>
          ))}
        </p>
      )}
      {topic.gaps && (
        <section className="rounded-md border border-border p-3 space-y-1">
          <h3 className="text-sm font-semibold">Check for yourself</h3>
          {topic.gaps.map((g) => <p key={g} className="text-sm text-muted-foreground">{g}</p>)}
        </section>
      )}
    </article>
  );
}

export function ReferencePage() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<TopicId | null>(currentTopic);
  useEffect(() => {
    const onHash = () => setSelected(currentTopic());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // On a phone the topic list sits above the text, so bring the chosen topic into view.
  useEffect(() => {
    if (selected && window.innerWidth < 768) document.getElementById('topic-title')?.scrollIntoView?.({ block: 'start' });
  }, [selected]);

  const found = useMemo(() => searchTopics(query), [query]);
  const topic = TOPIC_BY_ID.get(selected ?? TOPICS[0].id)!;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Sewing reference</h1>
        <p className="text-sm text-muted-foreground">Stitches, straps, webbing and repairs for gear making, with the page each fact came from.</p>
        <p className="text-sm">New to sewing? Start with the <a className="underline" href="#/learn">practice pieces</a>.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)] items-start">
        <div className="space-y-3">
          <label htmlFor="reference-search" className="sr-only">Search the reference</label>
          <input
            id="reference-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search, e.g. skipped stitches"
            className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <nav aria-label="Reference topics">
            <ul className="space-y-0.5">
              {found.map((t) => (
                <li key={t.id}>
                  <a
                    href={topicHref(t.id)}
                    aria-current={t.id === topic.id ? 'page' : undefined}
                    className={`block rounded-md px-2 py-1.5 text-sm hover:bg-muted ${t.id === topic.id ? 'bg-muted font-semibold' : ''}`}
                  >
                    {t.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          {found.length === 0 && <p role="status" className="text-sm text-muted-foreground">Nothing matches “{query}”.</p>}
        </div>
        <div className="space-y-6 min-w-0">
          <Topic topic={topic} />
          <footer className="border-t border-border pt-3 space-y-2 text-xs text-muted-foreground">
            <p>{SAFETY_NOTE}</p>
            <div>
              <p>Sources for this topic, all free US government publications:</p>
              <ul aria-label="Sources for this topic" className="list-disc pl-5 space-y-1 pt-1">
                {sourcesForTopic(topic).map((s) => (
                  <li key={s.id}><a className="underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a>. {s.scope}</li>
                ))}
              </ul>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
