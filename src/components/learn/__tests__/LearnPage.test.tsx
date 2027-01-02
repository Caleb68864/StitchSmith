import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { LearnPage } from '../LearnPage.js';
import { LEARN_STEPS, LEARN_STORAGE_KEY } from '../../../lib/learn/index.js';

beforeEach(() => { window.history.replaceState(null, '', '#/learn'); localStorage.clear(); });
afterEach(() => { vi.restoreAllMocks(); });

const stepEl = (n: number) => screen.getByTestId(`learn-step-${n}`);
const boxes = (n: number) => within(stepEl(n)).getAllByRole('checkbox') as HTMLInputElement[];
const progress = () => screen.getByTestId('learn-progress').textContent;

describe('LearnPage', () => {
  it('shows ten steps, each with what to cut, how, a pass check and its pages', () => {
    render(<LearnPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Learn to sew' })).toBeTruthy();
    for (const s of LEARN_STEPS) {
      const el = within(stepEl(s.n));
      expect(el.getByRole('heading', { level: 2, name: new RegExp(`^Step ${s.n}\\. ${s.title}`) })).toBeTruthy();
      expect(el.getByText('What to cut')).toBeTruthy();
      expect(el.getByText('How to do it')).toBeTruthy();
      expect(el.getByRole('group', { name: /Pass check/ })).toBeTruthy();
      expect(el.getAllByText(new RegExp(`Army fabric repair course, ${s.page}`)).length).toBeGreaterThan(0);
      expect(boxes(s.n)).toHaveLength(s.checks.length);
    }
  });

  it('marks what is ours, is not an official course and asks for nothing personal', () => {
    render(<LearnPage />);
    expect(screen.getByText(/It is not an official Army course/)).toBeTruthy();
    expect(screen.getByTestId('learn-safety').textContent).toMatch(/^Our safety note, not the course's: needles, scissors and irons/);
    expect(screen.getByText(/Who each step suits is our suggestion/)).toBeTruthy();
    expect(screen.getByText(/never asks for a name or an age/)).toBeTruthy();
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.getByText(/It calls seam 4 the hardest/)).toBeTruthy();
    const next = within(screen.getByRole('region', { name: /After step 10/ }));
    expect(next.getByText(/Our suggestion, not the course's/)).toBeTruthy();
    expect(next.getByRole('link', { name: 'Beanie' }).getAttribute('href')).toBe('#/beanie');
    expect(screen.getByRole('link', { name: 'patch calculator' }).getAttribute('href')).toBe('#/reference?topic=patching');
  });

  it('ticks survive a reload and reset clears them', () => {
    render(<LearnPage />);
    expect(progress()).toBe('0 of 10 steps done');
    expect((screen.getByRole('button', { name: 'Reset ticks' }) as HTMLButtonElement).disabled).toBe(true);
    for (const b of boxes(1)) fireEvent.click(b);
    fireEvent.click(boxes(3)[0]);
    expect(progress()).toBe('1 of 10 steps done');
    expect(within(stepEl(1)).getByText('Done')).toBeTruthy();

    cleanup();
    render(<LearnPage />);
    expect(progress()).toBe('1 of 10 steps done');
    expect(boxes(1).every((b) => b.checked)).toBe(true);
    expect(boxes(3).map((b) => b.checked)).toEqual([true, false, false, false, false, false]);

    fireEvent.click(screen.getByRole('button', { name: 'Reset ticks' }));
    expect(progress()).toBe('0 of 10 steps done');
    expect(boxes(1).some((b) => b.checked)).toBe(false);
    expect(localStorage.getItem(LEARN_STORAGE_KEY)).toBeNull();
    cleanup();
    render(<LearnPage />);
    expect(progress()).toBe('0 of 10 steps done');
  });

  it('still works when storage is blocked, and says so', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    render(<LearnPage />);
    expect(screen.queryByTestId('learn-unsaved')).toBeNull();
    for (const b of boxes(2)) fireEvent.click(b);
    expect(progress()).toBe('1 of 10 steps done');
    expect(screen.getByTestId('learn-unsaved').textContent).toMatch(/blocking storage/);
  });

  it('prints from a button and hides navigation in the print layout', () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    render(<LearnPage />);
    const button = screen.getByRole('button', { name: 'Print, one step per page' });
    fireEvent.click(button);
    expect(print).toHaveBeenCalledOnce();
    expect(button.closest('.print\\:hidden')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sewing reference' }).closest('.print\\:hidden')).toBeTruthy();
    expect(document.querySelectorAll('.learn-step')).toHaveLength(10);
    vi.unstubAllGlobals();
  });
});
