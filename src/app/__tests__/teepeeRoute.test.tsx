import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { App } from '../App.js';

const LAZY_TIMEOUT = 20_000;
vi.setConfig({ testTimeout: LAZY_TIMEOUT + 10_000 });

beforeEach(() => {
  window.history.replaceState(null, '', '#/');
  localStorage.clear();
});

describe('teepee route', () => {
  it('opens the teepee page from its hash', async () => {
    window.history.replaceState(null, '', '#/teepee');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Teepee calculator', level: 1 }, { timeout: LAZY_TIMEOUT })).toBeTruthy();
  });

  it('opens a goal from the query in the hash', async () => {
    window.history.replaceState(null, '', '#/teepee?goal=size');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Teepee calculator', level: 1 }, { timeout: LAZY_TIMEOUT })).toBeTruthy();
    expect(await screen.findByLabelText(/^Height \(/)).toBeTruthy();
    expect(screen.queryByTestId('goal-picker')).toBeNull();
    expect(window.location.hash).toBe('#/teepee?goal=size');
    expect(document.title).toBe('StitchSmith — Teepee calculator');
  });

  it('shows the goal picker for an unknown goal', async () => {
    window.history.replaceState(null, '', '#/teepee?goal=nonsense');
    render(<App />);
    expect(await screen.findByTestId('goal-picker', {}, { timeout: LAZY_TIMEOUT })).toBeTruthy();
  });

  it('links to it from the landing header and still has exactly one Kit builder link', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Teepee calculator' }).getAttribute('href')).toMatch(/#\/teepee$/);
    expect(screen.getByRole('link', { name: 'Kit builder' }).getAttribute('href')).toMatch(/#\/kit$/);
    expect(screen.getByRole('link', { name: 'Open Teepee calculator' }).getAttribute('href')).toBe('#/teepee');
  });

  it('sets the document title', async () => {
    window.history.replaceState(null, '', '#/teepee');
    render(<App />);
    await screen.findByRole('heading', { name: 'Teepee calculator', level: 1 }, { timeout: LAZY_TIMEOUT });
    expect(document.title).toBe('StitchSmith — Teepee calculator');
  });

  it('returns to the landing page with Back to home', async () => {
    window.history.replaceState(null, '', '#/teepee');
    render(<App />);
    await screen.findByRole('heading', { name: 'Teepee calculator', level: 1 }, { timeout: LAZY_TIMEOUT });
    fireEvent.click(screen.getByRole('button', { name: 'Back to home' }));
    expect(screen.getByRole('link', { name: 'Teepee calculator' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Teepee calculator', level: 1 })).toBeNull();
  });

  it('leaves generator routes in the switcher header', async () => {
    window.history.replaceState(null, '', '#/sling');
    render(<App />);
    expect(await screen.findByRole('combobox', { name: 'Switch generator' }, { timeout: LAZY_TIMEOUT })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Teepee calculator', level: 1 })).toBeNull();
  });

  it('shows the tool cards on the landing page and filters them by search', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Planning tools' })).toBeTruthy();
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'hot tent' } });
    expect(screen.getByRole('link', { name: 'Open Teepee calculator' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Open Kit builder' })).toBeNull();
    expect(screen.queryByText(/Nothing matches/)).toBeNull();
    fireEvent.change(search, { target: { value: 'zzzqqq' } });
    expect(screen.queryByRole('heading', { name: 'Planning tools' })).toBeNull();
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });
});
