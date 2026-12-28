import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ExportPanel } from '../ExportPanel.js';
import { makeDefaultWindShirtProject } from '../../../state/useWindShirtProject.js';
import { EXAMPLE_BODY_MM } from '../../../generators/wind-shirt/defaults.js';
import { buildPattern } from '../../../generators/wind-shirt/index.js';

afterEach(cleanup);

describe('wind shirt measurement requirement', () => {
  it('keeps example previews available but blocks every pattern export', () => {
    const project = makeDefaultWindShirtProject();
    expect(buildPattern(project.inputs).ok).toBe(true);
    render(<ExportPanel project={project} inputs={project.inputs} hasErrors={false} />);
    expect(screen.getByRole('status').textContent).toContain('preview only');
    expect(screen.getByRole('button', { name: 'SVG' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'PDF' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'DXF' })).toHaveProperty('disabled', true);
    // Nothing is invalid, only incomplete: the generic validation hint would be wrong.
    expect(screen.queryByText(/Fix validation errors/)).toBeNull();
  });

  it('requires every body measurement even if the rest have been entered', () => {
    const inputs = { ...EXAMPLE_BODY_MM, units: 'mm' as const, wrist: undefined };
    render(<ExportPanel project={makeDefaultWindShirtProject()} inputs={inputs} hasErrors={false} />);
    expect(screen.getByRole('status').textContent).toContain('Wrist');
    expect(screen.getByRole('button', { name: 'SVG' })).toHaveProperty('disabled', true);
  });

  it('allows export once all measurements are explicitly supplied', () => {
    const inputs = { ...EXAMPLE_BODY_MM, units: 'mm' as const };
    render(<ExportPanel project={makeDefaultWindShirtProject()} inputs={inputs} hasErrors={false} />);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'SVG' })).toHaveProperty('disabled', false);
  });
});
