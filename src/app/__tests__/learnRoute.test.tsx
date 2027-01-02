import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { App } from '../App.js';

const LAZY_TIMEOUT = 20_000;
vi.setConfig({ testTimeout: LAZY_TIMEOUT + 10_000 });

beforeEach(() => {
  window.history.replaceState(null, '', '#/');
  localStorage.clear();
});

describe('learn route', () => {
  it('opens from its hash and sets the title', async () => {
    window.history.replaceState(null, '', '#/learn');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Learn to sew', level: 1 }, { timeout: LAZY_TIMEOUT })).toBeTruthy();
    expect(document.title).toBe('StitchSmith — Learn to sew');
    expect(window.location.hash).toBe('#/learn');
  });

  it('is linked from the landing header and the planning tools', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Learn to sew' }).getAttribute('href')).toMatch(/#\/learn$/);
    expect(screen.getByRole('link', { name: 'Open Learn to sew' }).getAttribute('href')).toBe('#/learn');
  });

  it('is linked from the reference page, and Back to home leaves it', async () => {
    window.history.replaceState(null, '', '#/reference');
    render(<App />);
    const link = await screen.findByRole('link', { name: 'practice pieces' }, { timeout: LAZY_TIMEOUT });
    expect(link.getAttribute('href')).toBe('#/learn');
    fireEvent.click(screen.getByRole('button', { name: 'Back to home' }));
    expect(screen.getByRole('link', { name: 'Learn to sew' })).toBeTruthy();
  });
});
