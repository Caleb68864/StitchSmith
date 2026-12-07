import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { KitPage } from '../KitPage.js';
import { makeDefaultSlingProject } from '../../../state/useSlingProject.js';
import { makeDefaultMicroRigProject } from '../../../state/useMicroRigProject.js';
import { makeDefaultCircleSkirtProject } from '../../../state/useCircleSkirtProject.js';
import { buildShoppingList } from '../../../lib/kit/shopping.js';
import { resolveKit } from '../../../lib/kit/resolve.js';
import { makeEmptyKit, parseKit } from '../../../lib/kit/file.js';
import { computeKitWeight } from '../../../lib/kit/weight.js';
import { planKit } from '../../../lib/kit/yardage.js';

const download = vi.fn();
vi.mock('../../../utils/download.js', () => ({ downloadTextFile: (...args: unknown[]) => download(...args), downloadBlob: vi.fn() }));
const projectFile = (value: unknown, name: string) => new File([JSON.stringify(value)], name, { type: 'application/json' });
function add(...files: File[]) { fireEvent.change(screen.getByTestId('kit-add-input'), { target: { files } }); }
const bodyRows = (table: HTMLElement) => within(table).getAllByRole('row').slice(1);

describe('KitPage', () => {
  beforeEach(() => download.mockClear());
  afterEach(cleanup);
  it('test_01_empty_state: shows intro without derived sections', () => {
    render(<KitPage />);
    expect(screen.getByRole('heading', { name: 'Kit builder' })).toBeTruthy();
    expect(screen.getByText('Add saved project files (Save Project from a generator page) to plan fabric, webbing and hardware for a whole kit.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Shopping list' })).toBeNull(); expect(screen.queryByRole('alert')).toBeNull();
  });
  it('test_02_add_project: adds a saved sling', async () => {
    render(<KitPage />); add(projectFile(makeDefaultSlingProject(), 'sling.json'));
    const member = await screen.findByTestId('kit-member-m1'); expect(member.textContent).toContain('My Sling');
    expect(screen.getByRole('heading', { name: 'Shopping list' })).toBeTruthy(); expect(screen.getByRole('heading', { name: 'Fabric to buy' })).toBeTruthy();
  });
  it('test_03_two_projects_merged: merges member and hardware rows', async () => {
    render(<KitPage />); add(projectFile(makeDefaultSlingProject(), 'sling.json'), projectFile(makeDefaultMicroRigProject(), 'rig.json'));
    await screen.findByTestId('kit-member-m2');
    const kit = makeEmptyKit('test');
    const sling = makeDefaultSlingProject(); const rig = makeDefaultMicroRigProject();
    const resolved = resolveKit({ ...kit, members: [sling, rig].map((p, i) => ({ id: `m${i + 1}`, label: p.projectName, quantity: 1, project: { schemaVersion: p.schemaVersion, generatorId: p.generatorId, projectName: p.projectName, inputs: { ...p.inputs } } })) });
    expect(resolved.ok).toBe(true);
    if (resolved.ok) expect(bodyRows(screen.getByTestId('kit-hardware-table'))).toHaveLength(buildShoppingList(resolved.members).hardware.length);
  });
  it('test_04_quantity: scales first hardware quantity', async () => {
    render(<KitPage />); add(projectFile(makeDefaultSlingProject(), 'sling.json')); await screen.findByTestId('kit-member-m1');
    const table = screen.getByTestId('kit-hardware-table'); const rows = bodyRows(table);
    if (rows.length) { const before = Number(within(rows[0]).getAllByRole('cell')[2].textContent); fireEvent.change(screen.getByLabelText('Quantity for My Sling'), { target: { value: '2' } }); await waitFor(() => expect(within(bodyRows(table)[0]).getAllByRole('cell')[2].textContent).toBe(String(before * 2))); }
    else {
      const stripTable = screen.getAllByRole('table')[1];
      const stripRow = bodyRows(stripTable)[0];
      expect(stripRow).toBeTruthy();
      const before = Number(within(stripRow).getAllByRole('cell')[2].textContent);
      fireEvent.change(screen.getByLabelText('Quantity for My Sling'), { target: { value: '2' } });
      await waitFor(() => expect(Number(within(bodyRows(stripTable)[0]).getAllByRole('cell')[2].textContent)).toBe(before * 2));
    }
  });
  it('test_05_remove: removes member and returns empty state', async () => {
    render(<KitPage />); add(projectFile(makeDefaultSlingProject(), 'sling.json')); await screen.findByTestId('kit-member-m1'); fireEvent.click(screen.getByRole('button', { name: 'Remove My Sling' }));
    await waitFor(() => expect(screen.queryByTestId('kit-member-m1')).toBeNull()); expect(screen.getByText(/Add saved project files/)).toBeTruthy();
  });
  it('test_06_invalid_file: reports malformed JSON with filename', async () => {
    render(<KitPage />); add(new File(['nope'], 'broken.json', { type: 'application/json' }));
    const alert = await screen.findByRole('alert'); expect(alert.textContent).toContain('broken.json'); expect(alert.textContent).toContain('not valid JSON'); expect(screen.queryByTestId('kit-member-m1')).toBeNull();
  });
  it('test_07_unsupported_generator: refuses skirt and still adds sling', async () => {
    render(<KitPage />); add(projectFile(makeDefaultCircleSkirtProject(), 'skirt.json'), projectFile(makeDefaultSlingProject(), 'sling.json'));
    expect((await screen.findByTestId('kit-member-m1')).textContent).toContain('My Sling'); expect(screen.getByRole('alert').textContent).toContain('not supported in kits');
  });
  it('test_08_width_changes_plan: preset and custom widths are applied', async () => {
    render(<KitPage />); add(projectFile(makeDefaultSlingProject(), 'sling.json')); await screen.findByTestId('kit-fabric-table');
    fireEvent.change(screen.getByLabelText('Fabric width'), { target: { value: '60' } });
    const p = planKit({ ...makeEmptyKit('x'), members: [{ id: 'm1', label: 'My Sling', quantity: 1, project: { schemaVersion: makeDefaultSlingProject().schemaVersion, generatorId: 'sling', inputs: { ...makeDefaultSlingProject().inputs } } }] }, { widthMm: 1524 });
    expect(p.ok).toBe(true);
    if (!p.ok) throw new Error(p.error);
    expect(p.plan.materials.length).toBeGreaterThan(0);
    await waitFor(() => expect(within(bodyRows(screen.getByTestId('kit-fabric-table'))[0]).getAllByRole('cell')[2].textContent).toBe(p.plan.materials[0].lengthM.toFixed(2)));
    fireEvent.change(screen.getByLabelText('Fabric width'), { target: { value: 'custom' } }); fireEvent.change(screen.getByLabelText('Custom width (inches)'), { target: { value: '70' } }); expect(screen.queryByText('Enter a width')).toBeNull(); expect(screen.getByTestId('kit-fabric-table')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Custom width (inches)'), { target: { value: '0' } }); expect(screen.getByText('Enter a width')).toBeTruthy(); expect(screen.queryByTestId('kit-fabric-table')).toBeNull();
  });
  it('test_09_weight_never_defaulted: only typed densities count', async () => {
    render(<KitPage />); add(projectFile(makeDefaultSlingProject(), 'sling.json')); await screen.findByTestId('kit-weight-total');
    expect(screen.getByTestId('kit-weight-total').textContent).toBe('-'); expect(screen.getByTestId('kit-weight-status').textContent).toMatch(/^Incomplete/);
    const inputs = screen.getAllByLabelText(/^Density for /) as HTMLInputElement[]; expect(inputs.every(input => input.value === '')).toBe(true);
    inputs.forEach(input => fireEvent.change(input, { target: { value: '1' } })); await waitFor(() => expect(screen.getByTestId('kit-weight-status').textContent).toBe('Complete'));
    const current = makeEmptyKit('x'); const resolved = resolveKit({ ...current, members: [{ id: 'm1', label: 'My Sling', quantity: 1, project: { schemaVersion: 9, generatorId: 'sling', inputs: { ...makeDefaultSlingProject().inputs } } }] });
    if (resolved.ok) { const list = buildShoppingList(resolved.members); const densities = { fabricGsm: Object.fromEntries(list.fabric.map(r => [r.materialId, 1])), stripGPerM: Object.fromEntries(list.strips.map(r => [`${r.materialId}|${Math.round(r.widthMm * 10) / 10}`, 1])) }; const expected = computeKitWeight(list, densities); expect(screen.getByTestId('kit-weight-total').textContent).toBe(`${expected.totalG.toFixed(1)} g`); }
    if (inputs[0]) {
      fireEvent.change(inputs[0], { target: { value: '0' } }); await waitFor(() => expect(screen.getByTestId('kit-weight-status').textContent).toMatch(/^Incomplete/));
      const currentInput = screen.getByLabelText(`Density for ${inputs[0].getAttribute('aria-label')?.replace('Density for ', '')}`);
      fireEvent.change(currentInput, { target: { value: '1' } }); await waitFor(() => expect(screen.getByTestId('kit-weight-status').textContent).toBe('Complete'));
      fireEvent.change(currentInput, { target: { value: 'abc' } });
      await waitFor(() => expect(screen.getByTestId('kit-weight-status').textContent).toMatch(/^Incomplete/));
    }
  });
  it('test_10_save_open_and_downloads: round trips kit and exports files', async () => {
    const view = render(<KitPage />); add(projectFile(makeDefaultSlingProject(), 'sling.json')); await screen.findByTestId('kit-member-m1'); fireEvent.click(screen.getByRole('button', { name: 'Save kit' }));
    const [filename, content, mime] = download.mock.calls.at(-1) as [string, string, string]; expect(filename.endsWith('.kit.json')).toBe(true); expect(mime).toBe('application/json');
    const parsed = parseKit(content); expect(parsed.ok).toBe(true); if (parsed.ok) expect(parsed.kit.members.some(member => member.label === 'My Sling')).toBe(true);
    view.unmount(); render(<KitPage />); fireEvent.change(screen.getByTestId('kit-open-input'), { target: { files: [new File([content], filename, { type: 'application/json' })] } }); await screen.findByTestId('kit-member-m1');
    const material = screen.getByTestId('kit-fabric-table').querySelector('tbody td')?.textContent ?? ''; fireEvent.click(screen.getByRole('button', { name: `Download marker SVG for ${material}` })); expect(download.mock.calls.at(-1)?.[2]).toBe('image/svg+xml'); expect(download.mock.calls.at(-1)?.[1]).toMatch(/^<svg/);
    fireEvent.click(screen.getByRole('button', { name: 'Download shopping list CSV' })); expect(download.mock.calls.at(-1)?.[2]).toBe('text/csv'); fireEvent.click(screen.getByRole('button', { name: 'Download buy report (CSV)' })); expect(download.mock.calls.at(-1)?.[2]).toBe('text/csv');
  });
});
