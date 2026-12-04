/** Draped top quilt perimeter check; loft and fill are outside the cloth model. */
import type { Piece } from '../../lib/pattern-engine/graph/Piece.js';
import type { PiecePlacement } from '../../lib/fold-engine/index.js';
import type { PinSpec, SeamSpec, Solid, Vec3 } from '../../lib/cloth-engine/index.js';
import { quiltGeometry, SHELL_ID, LINER_ID } from './buildPattern.js';
import type { ResolvedInputs } from './types.js';

/** [mock-derived] This is a 3D pose, not a pattern number; no vault source exists. */
export const SLEEPER_HEIGHT_MM = 200;

/** [mock-derived] Pad-sized 3D pose only; no vault source exists for this block. */
export function sleeperBlock(r: ResolvedInputs): { width: number; height: number; length: number } {
  return { width: r.pad_width, height: SLEEPER_HEIGHT_MM, length: r.length };
}

export interface QuiltAssembly {
  pieces: Piece[];
  placements: Record<string, PiecePlacement>;
  seams: SeamSpec[];
  pins: PinSpec[];
  solids: Solid[];
  gravity: Vec3;
  report: string[];
}

const IN = 25.4;
const fmtIn = (mm: number) => (mm / IN).toFixed(1);

export function quiltAssembly(pieces: Piece[], r: ResolvedInputs): QuiltAssembly | null {
  if (r.kind === 'underquilt' || r.join_widths) return null;
  const shell = pieces.find((p) => p.id === SHELL_ID), liner = pieces.find((p) => p.id === LINER_ID);
  if (!shell || !liner) return null;
  const g = quiltGeometry(r);
  const panels = [[shell, g.shell, SLEEPER_HEIGHT_MM + 40], [liner, g.liner, SLEEPER_HEIGHT_MM + 15]] as const;
  const placements: Record<string, PiecePlacement> = {};
  for (const [piece, outline, height] of panels) placements[piece.id] = {
    keep: true, rx: -90, dx: -outline.cx, dy: -height, dz: -(outline.yAt(0) + r.length / 2),
  };
  const labels = ['head', 'right side', 'foot', 'left side'];
  const seams: SeamSpec[] = labels.map((label, i) => {
    const j = (i + 1) % 4;
    return {
      label,
      a: { pieceId: SHELL_ID, from: g.shell.finished[i], to: g.shell.finished[j] },
      b: { pieceId: LINER_ID, from: g.liner.finished[i], to: g.liner.finished[j] },
    };
  });
  const block = sleeperBlock(r);
  const solids: Solid[] = [{ kind: 'box', center: [0, block.height / 2, 0], half: [block.width / 2, block.height / 2, block.length / 2] }];
  const report = [
    `The quilt (shell and liner sewn round the perimeter) is draped over a ${fmtIn(block.width)}" × ${fmtIn(block.length)}" block ${fmtIn(SLEEPER_HEIGHT_MM)}" high.`,
    'Loft, fill and baffles are not modelled, so the check shows the drape and the perimeter seam only; footbox closure, neck drawcord and pad straps are not drawn.',
  ];
  return { pieces: [shell, liner], placements, seams, pins: [], solids, gravity: [0, -0.01, 0], report };
}
