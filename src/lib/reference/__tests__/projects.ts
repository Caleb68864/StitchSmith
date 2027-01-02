/** Default projects with a known answer: does the nylon-gear stitch guide apply? Not a .test.ts. */
import type { Step } from '../../pattern-engine/instructions/Step.js';
import * as beanie from '../../../generators/beanie/index.js';
import { makeDefaultBeanieProject } from '../../../state/useBeanieProject.js';
import * as paddedStrap from '../../../generators/padded-strap/index.js';
import { makeDefaultPaddedStrapProject } from '../../../state/usePaddedStrapProject.js';
import * as clamshell from '../../../generators/clamshell-pack/index.js';
import { makeDefaultClamshellPackProject } from '../../../state/useClamshellPackProject.js';
import * as windShirt from '../../../generators/wind-shirt/index.js';
import { makeDefaultWindShirtProject } from '../../../state/useWindShirtProject.js';

type Built = { ok: true; value: { steps: Step[] } } | { ok: false };
const steps = (r: unknown): Step[] => {
  const b = r as Built;
  if (!b.ok) throw new Error('default project does not build');
  return b.value.steps;
};

export const DEFAULT_PROJECTS: { name: string; guide: boolean; steps: () => Step[] }[] = [
  { name: 'padded strap', guide: true, steps: () => steps(paddedStrap.buildPattern(makeDefaultPaddedStrapProject().inputs)) },
  { name: 'clamshell pack', guide: true, steps: () => steps(clamshell.buildPattern(makeDefaultClamshellPackProject().inputs)) },
  { name: 'beanie', guide: false, steps: () => steps(beanie.buildPattern(makeDefaultBeanieProject().inputs)) },
  { name: 'wind shirt', guide: false, steps: () => steps(windShirt.buildPattern(makeDefaultWindShirtProject().inputs)) },
];
