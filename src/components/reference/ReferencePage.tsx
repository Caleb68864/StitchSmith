import { useEffect, useMemo, useState } from 'react';
import { SAFETY_NOTE, SOURCE, TOPICS, TOPIC_BY_ID, searchTopics, topicFromHash, topicHref, type RefPoint, type RefTopic, type TopicId } from '../../lib/reference/index.js';
import { Calculator } from './Calculators.js';

const currentTopic = (): TopicId | null => topicFromHash(window.location.hash);

function Cite({ p }: { p: RefPoint }) {
  const label = p.basis === 'shop' ? 'build measurement' : p.basis === 'derived' ? `worked out from p. ${p.page}` : `p. ${p.page}`;
  return <span className="text-xs text-muted-foreground whitespace-nowrap"> ({label})</span>;
}

function Topic({ topic }: { topic: RefTopic }) {
  return (
    <article aria-labelledby="topic-title" className="space-y-5 min-w-0">
      <header className="space-y-2">
        <h2 id="topic-title" className="scroll-mt-16 text-xl font-semibold">{topic.title}</h2>
        <p className="text-sm">{topic.summary}</p>
      </header>
      {topic.calculator && <Calculator key={topic.id} id={topic.calculator} />}
      <ul className="list-disc pl-5 space-y-2 text-sm">
        {topic.points.map((p) => <li key={p.text}>{p.text}<Cite p={p} /></li>)}
      </ul>
      {topic.tables?.map((t) => (
        <div key={t.caption} className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <caption className="text-left text-sm font-semibold pb-1">{t.caption} <span className="text-xs font-normal text-muted-foreground">(p. {t.page})</span></caption>
            <thead>
              <tr>{t.columns.map((c) => <th key={c} scope="col" className="text-left text-xs font-semibold border-b border-border py-1.5 pr-4">{c}</th>)}</tr>
            </thead>
            <tbody>
              {t.rows.map((r) => <tr key={r.join('|')}>{r.map((c, i) => <td key={i} className="border-b border-border py-1.5 pr-4 align-top">{c}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      ))}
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
            <p>Page numbers refer to the <a className="underline" href={SOURCE.url} target="_blank" rel="noreferrer">{SOURCE.title}</a>, a free US government publication.</p>
          </footer>
        </div>
      </div>
    </div>
  );
}
