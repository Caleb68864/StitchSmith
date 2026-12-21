import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TeepeePage } from '../TeepeePage.js';

const RESULT_IDS = [
  'result-diameter', 'result-height', 'result-wall-angle', 'result-floor-area',
  'result-radius', 'result-sector', 'result-pole', 'result-standing',
];

beforeEach(() => localStorage.clear());

const text = (id: string) => screen.getByTestId(id).textContent ?? '';
const setNumber = (label: RegExp, value: number) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value: String(value) } });

describe('TeepeePage', () => {
  it('renders the heading and every result card with the defaults', () => {
    render(<TeepeePage />);
    expect(screen.getByRole('heading', { name: 'Teepee calculator', level: 1 })).toBeTruthy();
    for (const id of RESULT_IDS) expect(screen.getByTestId(id)).toBeTruthy();
    expect(text('result-diameter')).toContain('13.33 ft');
    expect(text('result-height')).toContain('7.45 ft');
  });

  it('recomputes when the sector angle changes', () => {
    render(<TeepeePage />);
    setNumber(/^Sector angle \(/, 180);
    expect(text('result-diameter')).toContain('10 ft');
    expect(text('result-height')).toContain('8.66 ft');
  });

  it('plans a tarp in reverse mode and applies one with Use this tarp', () => {
    render(<TeepeePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Tent → tarp' }));
    const plan = screen.getByTestId('teepee-plan');
    expect(plan.textContent).toContain('13.09 ft');
    expect(plan.textContent).toContain('15 × 20 ft');
    expect(plan.textContent).toContain('16 × 20 ft');
    fireEvent.click(within(plan).getByRole('button', { name: 'Use this tarp: 16 × 20 ft' }));
    expect(screen.getByRole('button', { name: 'Tarp → tent' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByTestId('teepee-plan')).toBeNull();
    const ft = parseFloat(/([\d.]+) ft/.exec(text('result-diameter'))![1]);
    expect(ft).toBeGreaterThanOrEqual(12);
  });

  it('switches display units', () => {
    render(<TeepeePage />);
    fireEvent.click(screen.getByRole('button', { name: 'm' }));
    expect(text('result-diameter')).toContain('4.06 m');
  });

  it('draws the cut diagram and the marking steps', () => {
    render(<TeepeePage />);
    const diagram = screen.getByTestId('teepee-diagram');
    expect(diagram.querySelector('svg [data-part="sector"]')).toBeTruthy();
    expect(within(screen.getByTestId('teepee-steps')).getAllByRole('listitem').length).toBeGreaterThanOrEqual(8);
  });

  it('shows an error and hides the results for a zero tarp width, then resets', () => {
    render(<TeepeePage />);
    setNumber(/^Tarp width/, 0);
    expect(screen.queryByTestId('teepee-results')).toBeNull();
    expect(screen.getByTestId('warnings-panel').textContent).toMatch(/tarp width/i);
    fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
    expect(text('result-diameter')).toContain('13.33 ft');
  });

  it('fills both sides from a standard size', () => {
    render(<TeepeePage />);
    fireEvent.change(screen.getByLabelText('Standard size'), { target: { value: 'us-16x20' } });
    expect((screen.getByLabelText(/^Tarp width/) as HTMLInputElement).value).toBe('16');
    expect((screen.getByLabelText(/^Tarp length/) as HTMLInputElement).value).toBe('20');
  });
});
