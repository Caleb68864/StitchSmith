import type { TeepeeGoal } from '../../lib/teepee/index.js';

export const GOALS: Array<{ id: TeepeeGoal; title: string; blurb: string }> = [
  { id: 'most', title: 'Use most of my tarp', blurb: 'Start from the tarp you own and see three ways to cut it.' },
  { id: 'size', title: 'Build to a size', blurb: 'Say how tall and wide the tent should be and get the tarp it needs.' },
  { id: 'angle', title: 'Pick my own angle', blurb: 'Choose the cut angle yourself, with tarps sewn together if you like.' },
];

/** The three starting points as big cards. */
export function GoalPicker({ onPick }: { onPick: (goal: TeepeeGoal) => void }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {GOALS.map((g) => (
        <button
          key={g.id}
          type="button"
          aria-label={g.title}
          aria-describedby={`goal-${g.id}-blurb`}
          data-testid={`goal-${g.id}`}
          onClick={() => onPick(g.id)}
          className="rounded-xl border border-border bg-card p-6 text-left shadow-sm transition hover:border-primary hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="block text-lg font-semibold">{g.title}</span>
          <span id={`goal-${g.id}-blurb`} className="mt-2 block text-sm text-muted-foreground">{g.blurb}</span>
        </button>
      ))}
    </div>
  );
}
