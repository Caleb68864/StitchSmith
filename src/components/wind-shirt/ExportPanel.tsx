import type { WindShirtInputs } from '../../generators/wind-shirt/types.js';
import type { WindShirtProject } from '../../state/useWindShirtProject.js';
import { MEASUREMENT_KEYS, MEASUREMENT_LABELS } from '../../lib/pattern-engine/drafting/measurements.js';
import { buildPattern, buildBom } from '../../generators/wind-shirt/index.js';
import { PatternExportPanel, type ExportAdapter } from '../shared/export/index.js';

interface Props {
  inputs: WindShirtInputs;
  project: WindShirtProject;
  hasErrors: boolean;
}

/** Thin adapter over the shared export panel. */
export function ExportPanel({ inputs, project, hasErrors }: Props) {
  const missing = MEASUREMENT_KEYS.filter((key) =>
    typeof inputs[key] !== 'number' || !Number.isFinite(inputs[key]) || inputs[key]! <= 0);
  const blocked = hasErrors || missing.length > 0;
  const build = () => { const r = buildPattern(inputs); return r.ok ? r.value : null; };
  const adapter: ExportAdapter = {
    generatorId: 'wind-shirt',
    projectName: project.projectName,
    hasErrors: blocked,
    groupByAssembly: true,
    defaultSeamAllowance: 0,
    buildPattern: () => { const r = build(); return r ? { id: 'wind-shirt', name: project.projectName, pieces: r.pieces } : null; },
    steps: () => build()?.steps ?? null,
    bom: () => buildBom(inputs),
  };
  return <>
    {missing.length > 0 && <p role="status" className="text-sm text-muted-foreground">
      Example measurements are for preview only. Enter the wearer’s measurements before exporting:
      {' '}{missing.map((key) => MEASUREMENT_LABELS[key]).join(', ')}.
    </p>}
    <PatternExportPanel adapter={adapter} />
  </>;
}
