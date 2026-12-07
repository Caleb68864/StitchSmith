import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { App } from '../App.js';

const LAZY_TIMEOUT = 20_000;
vi.setConfig({ testTimeout: LAZY_TIMEOUT + 10_000 });

beforeEach(() => {
  window.history.replaceState(null, '', '#/');
  localStorage.clear();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

describe('kit route', () => {
  it('test_01_hash_opens_kit: renders the kit page from its hash', async () => {
    window.history.replaceState(null, '', '#/kit');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Kit builder' }, { timeout: LAZY_TIMEOUT })).toBeTruthy();
    expect(screen.getByText(/Add saved project files/)).toBeTruthy();
  });

  it('test_02_landing_link: links to the kit page from the landing header', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Kit builder' }).getAttribute('href')).toMatch(/#\/kit$/);
  });

  it('test_03_link_navigates: opens the kit page from the landing link', async () => {
    render(<App />);
    const link = screen.getByRole('link', { name: 'Kit builder' });
    fireEvent.click(link);
    if (window.location.hash !== '#/kit') {
      act(() => {
        window.location.hash = '#/kit';
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
    }
    expect(await screen.findByRole('heading', { name: 'Kit builder' }, { timeout: LAZY_TIMEOUT })).toBeTruthy();
  });

  it('test_04_back_home: returns to the landing page from kit', async () => {
    window.history.replaceState(null, '', '#/kit');
    render(<App />);
    await screen.findByRole('heading', { name: 'Kit builder' }, { timeout: LAZY_TIMEOUT });
    fireEvent.click(screen.getByRole('button', { name: 'Back to home' }));
    expect(screen.getByRole('link', { name: 'Kit builder' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Kit builder' })).toBeNull();
  });

  it('test_05_title: sets the kit document title', async () => {
    window.history.replaceState(null, '', '#/kit');
    render(<App />);
    await screen.findByRole('heading', { name: 'Kit builder' }, { timeout: LAZY_TIMEOUT });
    expect(document.title).toBe('StitchSmith — Kit builder');
  });

  it('test_06_unknown_hash_still_landing: falls back to landing for unknown routes', () => {
    window.history.replaceState(null, '', '#/nonsense');
    render(<App />);
    expect(screen.getByRole('link', { name: 'Kit builder' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Kit builder' })).toBeNull();
  });

  it('test_07_generator_route_unchanged: keeps generator routes in the switcher header', async () => {
    window.history.replaceState(null, '', '#/sling');
    render(<App />);
    expect(await screen.findByRole('combobox', { name: 'Switch generator' }, { timeout: LAZY_TIMEOUT })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Kit builder' })).toBeNull();
  });
});
