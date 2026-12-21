import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { computeTeepee, DEFAULT_TEEPEE_INPUTS } from '../../../lib/teepee/model.js';
import type { TeepeeModel } from '../../../lib/teepee/types.js';
import { TeepeeScene } from '../TeepeeScene.js';

function defaults(): TeepeeModel {
  const r = computeTeepee(DEFAULT_TEEPEE_INPUTS);
  if (!r.ok) throw new Error('defaults failed');
  return r;
}

describe('TeepeeScene (no WebGL)', () => {
  it('renders, shows the WebGL notice and lists every object', () => {
    render(<TeepeeScene model={defaults()} />);
    expect(screen.getByText('The 3D scene needs WebGL.')).toBeTruthy();
    expect(screen.getByRole('img', { name: '3D teepee scene' })).toBeTruthy();
    expect(screen.getByTestId('teepee-scene').getAttribute('data-objects')).toBe('cot,ground,person,pipe,stove,tent');
  });

  it('unticking person removes it from data-objects', () => {
    render(<TeepeeScene model={defaults()} />);
    const box = screen.getByRole('checkbox', { name: 'person' }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(screen.getByTestId('teepee-scene').getAttribute('data-objects')).toBe('cot,ground,pipe,stove,tent');
  });

  it('has the four toggles and a reset button', () => {
    render(<TeepeeScene model={defaults()} />);
    for (const n of ['tent', 'stove', 'person', 'cot']) expect(screen.getByRole('checkbox', { name: n })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'reset view' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'reset view' }));
  });

  it('lists fit lines and the standing circle', () => {
    render(<TeepeeScene model={defaults()} />);
    const items = screen.getByTestId('teepee-fit').querySelectorAll('li');
    expect(items.length).toBe(4);
    expect(items[0].textContent).toContain('needs 18 in');
    expect(items[3].getAttribute('data-object')).toBe('standing');
    expect(items[3].textContent).toBe('Standing circle: 2.31 ft (2′ 4″) across');
  });

  it('unmounts without throwing', () => {
    const { unmount } = render(<TeepeeScene model={defaults()} />);
    expect(() => unmount()).not.toThrow();
  });
});
