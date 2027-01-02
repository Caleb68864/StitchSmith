import { BOX_X_SEQUENCE, boxXLegs, cornerNumber, cornerPoint, type BoxXBox, type Corner } from '../../lib/reference/index.js';

const BOX: BoxXBox = { left: 112, right: 292, top: 72, bottom: 142 };
const GAP = 7;
const CORNERS: Corner[] = ['UR', 'LR', 'LL', 'UL'];

/** Where each step's tag sits, so no tag covers a line it does not name. */
const TAGS: { step: number; x: number; y: number; text?: string }[] = [
  { step: 1, x: 318, y: 27, text: 'step 1: start' },
  { step: 2, x: 202, y: 159 },
  { step: 3, x: 247, y: 90 },
  { step: 4, x: 72, y: 107 },
  { step: 5, x: 157, y: 90 },
  { step: 6, x: 332, y: 107 },
];

/** Diagonals are dashed and the second pass over a side is dotted, so the three kinds of leg differ without colour. */
const dash = (leg: { repeat: boolean; a: [number, number]; b: [number, number] }) =>
  leg.repeat ? '2 4' : leg.a[0] !== leg.b[0] && leg.a[1] !== leg.b[1] ? '7 4' : undefined;

/**
 * Box-X sewing order drawn from BOX_X_SEQUENCE. Our own drawing, not a copy of
 * the manual's figure. The numbered list under it is the text equivalent.
 */
export function BoxXDiagram({ describedBy }: { describedBy?: string }) {
  const legs = boxXLegs(BOX, GAP);
  return (
    <figure className="space-y-2">
      <svg
        viewBox="0 0 364 196"
        role="img"
        aria-label={`Box-X sewing order: ${BOX_X_SEQUENCE.map(cornerNumber).join(', ')} by corner number`}
        aria-describedby={describedBy}
        data-testid="box-x-diagram"
        className="w-full max-w-xl h-auto text-foreground"
      >
        <defs>
          <marker id="boxx-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 1 1 L 9 5 L 1 9 z" fill="currentColor" />
          </marker>
        </defs>
        {/* Hardware to the left: a ring, with the webbing tab running off to the right. */}
        <rect x="6" y="52" width="34" height="110" rx="14" fill="none" stroke="currentColor" strokeWidth="5" opacity="0.55" />
        <rect x="26" y="40" width="338" height="134" className="fill-muted" stroke="currentColor" strokeWidth="1" opacity="0.9" />
        <text x="46" y="35" fontSize="11" fill="currentColor">hardware</text>
        <text x="130" y="35" fontSize="11" fill="currentColor">webbing</text>
        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {legs.map((leg, i) => {
            const mid = [(leg.a[0] + leg.b[0]) / 2, (leg.a[1] + leg.b[1]) / 2];
            // An arrow a little before the middle keeps the two diagonals' arrows off their crossing.
            const at = [leg.a[0] + (mid[0] - leg.a[0]) * 0.8, leg.a[1] + (mid[1] - leg.a[1]) * 0.8];
            return (
              <path
                key={i}
                data-leg={`${leg.from}-${leg.to}`}
                data-step={leg.step}
                d={`M ${leg.a[0]} ${leg.a[1]} L ${at[0]} ${at[1]} L ${leg.b[0]} ${leg.b[1]}`}
                strokeDasharray={dash(leg)}
                markerMid="url(#boxx-arrow)"
              />
            );
          })}
        </g>
        {CORNERS.map((c) => {
          const [x, y] = cornerPoint(c, BOX);
          const cx = x + (c[1] === 'R' ? 15 : -15);
          const cy = y + (c[0] === 'U' ? -15 : 15);
          return (
            <g key={c} data-corner={c}>
              <circle cx={cx} cy={cy} r="9" className="fill-background" stroke="currentColor" strokeWidth="1.5" />
              <text x={cx} y={cy + 4} fontSize="12" fontWeight="700" textAnchor="middle" fill="currentColor">{cornerNumber(c)}</text>
            </g>
          );
        })}
        {TAGS.map((t) => {
          const text = t.text ?? `step ${t.step}`;
          const w = text.length * 5.6 + 10;
          return (
            <g key={t.step} data-tag={t.step}>
              <rect x={t.x - w / 2} y={t.y - 11} width={w} height="15" rx="3" className="fill-background" stroke="currentColor" strokeWidth="0.75" />
              <text x={t.x} y={t.y} fontSize="10.5" textAnchor="middle" fill="currentColor">{text}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        Our drawing of the order in the list below. Circled numbers are corners, in the order the needle first reaches them. Solid: the four sides. Dashed: the diagonals. Dotted: the second pass over each short side, drawn just outside the first so both show.
      </figcaption>
    </figure>
  );
}
