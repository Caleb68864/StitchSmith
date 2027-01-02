import { TENSION_CASES, threadPaths, type SeamSection } from '../../lib/reference/index.js';

const SECTION: SeamSection = { top: 40, bottom: 84, left: 50, right: 226, holes: [78, 118, 158, 198] };
const MID = (SECTION.top + SECTION.bottom) / 2;

const NEEDLE = 'text-sky-700 dark:text-sky-300';
const BOBBIN = 'text-amber-700 dark:text-amber-400';
const BOBBIN_DASH = '5 3';

/**
 * Three seam cross-sections, drawn by us from the Navy manual's description.
 * The needle thread is solid and the bobbin thread dashed, each labelled, so
 * they read without colour. Each caption is the drawing's text equivalent.
 */
export function ThreadTensionDiagrams() {
  return (
    <section aria-label="Thread tension pictures" className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-3">
        {TENSION_CASES.map((c) => {
          const t = threadPaths(c.lock, SECTION);
          return (
            <figure key={c.id} data-testid={`tension-${c.id}`} className="rounded-md border border-border p-2 space-y-2">
              <svg viewBox="0 0 232 124" role="img" aria-label={`${c.title}: ${c.see}. Cause: ${c.cause}. Fix: ${c.fix}.`} className="w-full h-auto text-foreground">
                <text x="138" y="12" fontSize="9" textAnchor="middle" fill="currentColor">top of the fabric</text>
                <text x="138" y="120" fontSize="9" textAnchor="middle" fill="currentColor">underside</text>
                {/* Two layers of fabric, seen edge on. */}
                <rect x={SECTION.left} y={SECTION.top} width={SECTION.right - SECTION.left} height={MID - SECTION.top} className="fill-muted" stroke="currentColor" strokeWidth="0.75" />
                <rect x={SECTION.left} y={MID} width={SECTION.right - SECTION.left} height={SECTION.bottom - MID} className="fill-muted" stroke="currentColor" strokeWidth="0.75" />
                <g className={BOBBIN}>
                  <path data-thread="bobbin" d={t.bobbin} fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray={BOBBIN_DASH} />
                  <text x="46" y={t.bobbinRun + 3} fontSize="9" textAnchor="end" fill="currentColor">bobbin</text>
                </g>
                <g className={NEEDLE}>
                  <path data-thread="needle" d={t.needle} fill="none" stroke="currentColor" strokeWidth="2.2" />
                  <text x="46" y={t.needleRun + 3} fontSize="9" textAnchor="end" fill="currentColor">needle</text>
                </g>
              </svg>
              <figcaption className="text-xs space-y-1">
                <p className="font-semibold text-sm">{c.title}</p>
                <p><span className="font-medium">What you see:</span> {c.see}.</p>
                <p><span className="font-medium">Cause:</span> {c.cause}.</p>
                <p><span className="font-medium">Fix:</span> {c.fix}.</p>
              </figcaption>
            </figure>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="inline-flex items-center gap-1.5">
          <svg width="28" height="6" aria-hidden="true" className={NEEDLE}><line x1="0" y1="3" x2="28" y2="3" stroke="currentColor" strokeWidth="2.2" /></svg>
          Needle thread (solid line)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="28" height="6" aria-hidden="true" className={BOBBIN}><line x1="0" y1="3" x2="28" y2="3" stroke="currentColor" strokeWidth="2.2" strokeDasharray={BOBBIN_DASH} /></svg>
          Bobbin thread (dashed line)
        </span>
        <span>Our drawings of two layers of fabric seen edge on, not copies of the manual&apos;s figure.</span>
      </p>
    </section>
  );
}
