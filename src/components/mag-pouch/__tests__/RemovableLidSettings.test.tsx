import { buildPattern } from '../../../generators/mag-pouch/buildPattern.js';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RetentionSection } from '../sections/RetentionSection.js';
import { ConstructionSection } from '../sections/ConstructionSection.js';
import { MagPouchPage } from '../MagPouchPage.js';
import { makeDefaultMagPouchProject } from '../../../state/useMagPouchProject.js';
import type { MagPouchInputs } from '../../../generators/mag-pouch/types.js';

function inputs(overrides: Partial<MagPouchInputs> = {}): MagPouchInputs {
  return { ...makeDefaultMagPouchProject().inputs, ...overrides };
}
const CARD: Partial<MagPouchInputs> = { construction: 'pleated_card', retention: 'flap_velcro' };
const CLEARED = { lid_style: undefined, lid_front_closure: undefined, lid_root_hook: undefined, lid_root_travel: undefined };

describe('RetentionSection: lid style', () => {
  it('is absent for the folded-T and for open-top retention', () => {
    const { rerender } = render(<RetentionSection inputs={inputs({ construction: 'folded_t', retention: 'flap_velcro' })} errors={{}} onChange={vi.fn()} />);
    expect(screen.queryByLabelText('Lid style')).toBeNull();
    rerender(<RetentionSection inputs={inputs({ construction: 'pleated_card', retention: 'open_top_bungee' })} errors={{}} onChange={vi.fn()} />);
    expect(screen.queryByLabelText('Lid style')).toBeNull();
  });

  it('is present for the card with a Velcro lid and choosing removable sends lid_style', () => {
    const onChange = vi.fn();
    render(<RetentionSection inputs={inputs(CARD)} errors={{}} onChange={onChange} />);
    const sel = screen.getByLabelText('Lid style') as HTMLSelectElement;
    expect(sel.value).toBe('sewn');
    expect(screen.queryByLabelText(/Root hook strip/)).toBeNull();
    fireEvent.change(sel, { target: { value: 'removable' } });
    expect(onChange).toHaveBeenCalledWith({ lid_style: 'removable', loop_length: undefined });
  });

  it('removable shows the three extra fields; the shock cord hides hook and loop length', () => {
    const { rerender } = render(<RetentionSection inputs={inputs({ ...CARD, lid_style: 'removable' })} errors={{}} onChange={vi.fn()} />);
    expect(screen.getByLabelText('Lid front closure')).toBeTruthy();
    expect((screen.getByLabelText(/Root hook strip/) as HTMLInputElement).value).toBe('3');
    expect((screen.getByLabelText(/Lid travel/) as HTMLInputElement).value).toBe('3');
    expect(document.getElementById('hook-length')).not.toBeNull();
    expect(document.getElementById('loop-length')).not.toBeNull();
    expect(screen.getByText("One separate lid across all cells. The back stands taller (hook + travel above the cell tops) and carries one loop field across its inside; the lid's root hook strip rides on it, so one lid fits short and long magazines.")).toBeTruthy();
    expect(screen.getByText('Height of the hook strip across the underside of the lid root. 3" of purchase (vault: .308 compatibility synthesis).')).toBeTruthy();
    expect(screen.getByText('Loop field = hook + travel: a 6" field for 3" of travel (vault: LBV Rallyman pouch). The back grows by the same amount.')).toBeTruthy();
    rerender(<RetentionSection inputs={inputs({ ...CARD, lid_style: 'removable', lid_front_closure: 'bungee' })} errors={{}} onChange={vi.fn()} />);
    expect(document.getElementById('hook-length')).toBeNull();
    expect(document.getElementById('loop-length')).toBeNull();
    expect(document.getElementById('closure-overlap')).not.toBeNull();
  });

  it('a removable lid hides the lid length override (it is derived); a sewn lid shows it', () => {
    const { rerender } = render(<RetentionSection inputs={inputs({ ...CARD, lid_style: 'removable' })} errors={{}} onChange={vi.fn()} />);
    expect(document.getElementById('flap-length')).toBeNull();
    rerender(<RetentionSection inputs={inputs(CARD)} errors={{}} onChange={vi.fn()} />);
    expect(document.getElementById('flap-length')).not.toBeNull();
  });

  it('choosing sewn sends the four undefineds', () => {
    const onChange = vi.fn();
    render(<RetentionSection inputs={inputs({ ...CARD, lid_style: 'removable' })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Lid style'), { target: { value: 'sewn' } });
    const sent = onChange.mock.calls[0][0];
    for (const k of Object.keys(CLEARED)) expect(k in sent).toBe(true);
    expect(sent).toEqual(CLEARED);
  });

  it('leaving the Velcro lid clears the removable lid', () => {
    const onChange = vi.fn();
    render(<RetentionSection inputs={inputs({ ...CARD, lid_style: 'removable' })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Retention style'), { target: { value: 'flap_snap' } });
    const sent = onChange.mock.calls[0][0];
    expect(sent.retention).toBe('flap_snap');
    for (const k of Object.keys(CLEARED)) expect(k in sent).toBe(true);
  });

  it('shows the lid style and root errors', () => {
    render(<RetentionSection inputs={inputs({ ...CARD, lid_style: 'removable' })} errors={{ lid_style: 'bad style', lid_root_hook: 'bad hook', lid_root_travel: 'bad travel' }} onChange={vi.fn()} />);
    expect(screen.getByText('bad style')).toBeTruthy();
    expect(screen.getByText('bad hook')).toBeTruthy();
    expect(screen.getByText('bad travel')).toBeTruthy();
  });
});

describe('RetentionSection: removable lid details', () => {
  it('shows the lid_style error even when the lid style select is hidden (removable on a folded-T body)', () => {
    render(<RetentionSection inputs={inputs({ construction: 'folded_t', retention: 'flap_velcro', lid_style: 'removable' })} errors={{ lid_style: 'needs the pleated card' }} onChange={vi.fn()} />);
    expect(screen.queryByLabelText('Lid style')).toBeNull();
    expect(screen.getByText('needs the pleated card')).toBeTruthy();
  });

  it('the loop-length placeholder shows the loop actually cut: capped at the pouch front, not the uncapped hook + travel', () => {
    const r308 = { ...CARD, lid_style: 'removable' as const, loop_length: undefined, magazine: { mode: 'predefined' as const, presetId: 'pmag_308_20', units: 'in' as const }, cell_count: 2 };
    render(<RetentionSection inputs={inputs(r308)} errors={{}} onChange={vi.fn()} />);
    const loop = document.getElementById('loop-length') as HTMLInputElement;
    // Hook 3 + travel 3 = 6 is cut down to the pouch front: the placeholder must equal the piece that is cut.
    const piece = buildPattern(inputs(r308) as never).pattern.pieces.find((x) => x.id === 'lid-front-loop')!;
    const ys = piece.paths[0].edges.flatMap((e) => [e.start.y, e.end.y]);
    const cutIn = (Math.max(...ys) - Math.min(...ys)) / 25.4;
    expect(cutIn).toBeLessThan(6);
    expect(loop.placeholder).toBe(`${Number(cutIn.toFixed(3))} default`);
  });

  it('the loop length is empty with a hook + travel placeholder for a removable lid, and an entered value is sent', () => {
    const onChange = vi.fn();
    // The default project stores loop_length 4; a project without it (or one cleared) shows the default as a placeholder.
    render(<RetentionSection inputs={inputs({ ...CARD, lid_style: 'removable', loop_length: undefined })} errors={{}} onChange={onChange} />);
    const loop = document.getElementById('loop-length') as HTMLInputElement;
    expect(loop.value).toBe('');
    expect(loop.placeholder).toBe('5.25 default');
    expect(screen.getByText(/Default is hook \+ travel/)).toBeTruthy();
    fireEvent.change(loop, { target: { value: '4' } });
    expect(onChange).toHaveBeenCalledWith({ loop_length: 4 });
  });

  it('clearing an entered loop length goes back to the default', () => {
    const onChange = vi.fn();
    render(<RetentionSection inputs={inputs({ ...CARD, lid_style: 'removable', loop_length: 4 })} errors={{}} onChange={onChange} />);
    fireEvent.change(document.getElementById('loop-length') as HTMLInputElement, { target: { value: '' } });
    expect(onChange).toHaveBeenCalledWith({ loop_length: undefined });
  });

  it('a sewn lid still shows the 4" loop default', () => {
    render(<RetentionSection inputs={inputs(CARD)} errors={{}} onChange={vi.fn()} />);
    expect((document.getElementById('loop-length') as HTMLInputElement).value).toBe('4');
  });
});

describe('ConstructionSection: removable lid', () => {
  const TWO_DEEP: Partial<MagPouchInputs> = { ...CARD, cells_deep: 2 };
  it('the back height placeholder shows hook + travel and the help says the lid sets the minimum', () => {
    render(<ConstructionSection inputs={inputs({ ...TWO_DEEP, lid_style: 'removable' })} errors={{}} onChange={vi.fn()} />);
    const field = document.getElementById('back-height-above-pouch') as HTMLInputElement;
    expect(field.placeholder).toBe('6 default');
    expect(screen.getByText(/The removable lid sets the minimum \(hook \+ travel\)/)).toBeTruthy();
  });
  it('the placeholder follows the hook and travel, and a sewn lid keeps the back hem default', () => {
    const { rerender } = render(<ConstructionSection inputs={inputs({ ...TWO_DEEP, lid_style: 'removable', lid_root_hook: 2, lid_root_travel: 1.5 })} errors={{}} onChange={vi.fn()} />);
    expect((document.getElementById('back-height-above-pouch') as HTMLInputElement).placeholder).toBe('3.5 default');
    rerender(<ConstructionSection inputs={inputs(TWO_DEEP)} errors={{}} onChange={vi.fn()} />);
    expect((document.getElementById('back-height-above-pouch') as HTMLInputElement).placeholder).toBe('1 default');
  });

  it('switching to the folded-T clears the removable lid', () => {
    const onChange = vi.fn();
    render(<ConstructionSection inputs={inputs({ ...CARD, lid_style: 'removable' })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/^Construction$/i), { target: { value: 'folded_t' } });
    const sent = onChange.mock.calls[0][0];
    expect(sent).toMatchObject({ construction: 'folded_t', cell_count: 1 });
    for (const k of Object.keys(CLEARED)) expect(k in sent).toBe(true);
  });
});

describe('MagPouchPage: removable lid summary', () => {
  it('adds the root hook, travel and back rise rows only for a removable lid', () => {
    const sewn = makeDefaultMagPouchProject();
    sewn.inputs = { ...sewn.inputs, ...CARD };
    const { unmount } = render(<MagPouchPage project={sewn} updateInputs={vi.fn()} resetProject={vi.fn()} importProject={vi.fn()} />);
    expect(screen.queryByTestId('derived-lid-back-rise')).toBeNull();
    expect(screen.queryByTestId('derived-lid-root-hook')).toBeNull();
    unmount();
    const rem = makeDefaultMagPouchProject();
    rem.inputs = { ...rem.inputs, ...CARD, lid_style: 'removable' };
    render(<MagPouchPage project={rem} updateInputs={vi.fn()} resetProject={vi.fn()} importProject={vi.fn()} />);
    expect(screen.getByTestId('derived-lid-back-rise').textContent).toBe('6"');
    expect(screen.getByTestId('derived-lid-travel').textContent).toMatch(/^\d+(\.\d+)?"$/);
    expect(screen.getByTestId('derived-lid-root-hook').textContent).toMatch(/^\d+(\.\d+)?"$/);
  });
});

describe('MagPouchPage: two-deep back row', () => {
  it('labels the back mock-derived for a sewn lid but not for a removable lid (hook + travel is sourced)', () => {
    const base = makeDefaultMagPouchProject();
    base.inputs = { ...base.inputs, ...CARD, cells_deep: 2 };
    const { unmount } = render(<MagPouchPage project={base} updateInputs={vi.fn()} resetProject={vi.fn()} importProject={vi.fn()} />);
    expect(screen.getByTestId('derived-summary').textContent).toContain('above the pouch mouth (mock-derived)');
    unmount();
    const rem = makeDefaultMagPouchProject();
    rem.inputs = { ...rem.inputs, ...CARD, cells_deep: 2, lid_style: 'removable' };
    render(<MagPouchPage project={rem} updateInputs={vi.fn()} resetProject={vi.fn()} importProject={vi.fn()} />);
    const text = screen.getByTestId('derived-summary').textContent ?? '';
    expect(text).toContain('above the pouch mouth');
    expect(text).not.toContain('above the pouch mouth (mock-derived)');
  });
});
