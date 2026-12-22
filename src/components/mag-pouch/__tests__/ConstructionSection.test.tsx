import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { ConstructionSection } from '../sections/ConstructionSection.js';
import { RetentionSection } from '../sections/RetentionSection.js';
import { MagPouchPage } from '../MagPouchPage.js';
import { makeDefaultMagPouchProject } from '../../../state/useMagPouchProject.js';
import type { MagPouchInputs } from '../../../generators/mag-pouch/types.js';

function inputs(overrides: Partial<MagPouchInputs> = {}): MagPouchInputs {
  return { ...makeDefaultMagPouchProject().inputs, ...overrides };
}

describe('ConstructionSection', () => {
  it('disables the cell count for the folded-T and enables it for the card', () => {
    const onChange = vi.fn();
    const { rerender } = render(<ConstructionSection inputs={inputs()} errors={{}} onChange={onChange} />);
    expect((screen.getByLabelText(/^Cells$/i) as HTMLInputElement).disabled).toBe(true);
    rerender(<ConstructionSection inputs={inputs({ construction: 'pleated_card' })} errors={{}} onChange={onChange} />);
    expect((screen.getByLabelText(/^Cells$/i) as HTMLInputElement).disabled).toBe(false);
    expect(screen.getByLabelText(/Cell bottom/i)).toBeTruthy();
    expect(screen.getByLabelText(/Back hem/i)).toBeTruthy();
  });

  it('switching to the folded-T resets the cell count to 1', () => {
    const onChange = vi.fn();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', cell_count: 4 })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/^Construction$/i), { target: { value: 'folded_t' } });
    expect(onChange).toHaveBeenCalledWith({ construction: 'folded_t', cell_count: 1 });
  });

  it('shows the derived span as the override placeholder and surfaces field errors', () => {
    render(
      <ConstructionSection
        inputs={inputs({ construction: 'pleated_card' })}
        errors={{ cell_count: 'cell_count must be a whole number' }}
        onChange={vi.fn()}
        derived={{
          construction: 'pleated_card', platform: 'rifle_556', cellCount: 1, cellSpanIn: 3, palsColumns: 2,
          facePerCellIn: 4.8625, puckerPerSideIn: 0.93, pouchHeightIn: 5.25, exposedHeightIn: 2.25,
          flapLengthIn: 0, palsRows: 2, maxLayers: 8, caliberLocked: false,
        }}
      />,
    );
    expect((screen.getByLabelText(/Cell span/i) as HTMLInputElement).placeholder).toContain('3.00');
    expect(screen.getByText(/cell_count must be a whole number/)).toBeTruthy();
  });

  it('shows the cells-deep control only on the card', () => {
    const { rerender } = render(<ConstructionSection inputs={inputs()} errors={{}} onChange={vi.fn()} />);
    expect(screen.queryByLabelText(/Cells deep/i)).toBeNull();
    rerender(<ConstructionSection inputs={inputs({ construction: 'pleated_card' })} errors={{}} onChange={vi.fn()} />);
    expect((screen.getByLabelText(/Cells deep/i) as HTMLSelectElement).value).toBe('1');
    expect(screen.queryByLabelText(/Back height above pouch/i)).toBeNull();
    expect(screen.queryByLabelText(/Wrap allowance/i)).toBeNull();
  });

  it('two deep: face PALS checkbox is off by default, enabled with bungee, and toggles', () => {
    const onChange = vi.fn();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', cells_deep: 2, retention: 'open_top_bungee' })} errors={{}} onChange={onChange} />);
    const box = screen.getByLabelText(/Face PALS bars on the front pouches/) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(box.disabled).toBe(false);
    fireEvent.click(box);
    expect(onChange).toHaveBeenCalledWith({ face_pals: true });
  });

  it('changing Cells deep either way resets face_pals to undefined', () => {
    const up = vi.fn();
    const { unmount } = render(<ConstructionSection inputs={inputs({ construction: 'pleated_card' })} errors={{}} onChange={up} />);
    fireEvent.change(screen.getByLabelText(/Cells deep/i), { target: { value: '2' } });
    const a = up.mock.calls[0][0];
    expect('face_pals' in a).toBe(true);
    expect(a).toHaveProperty('face_pals', undefined);
    unmount();
    const down = vi.fn();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', cells_deep: 2, retention: 'open_top_bungee' })} errors={{}} onChange={down} />);
    fireEvent.change(screen.getByLabelText(/Cells deep/i), { target: { value: '1' } });
    const b = down.mock.calls[0][0];
    expect('face_pals' in b).toBe(true);
    expect(b).toHaveProperty('face_pals', undefined);
  });

  it('switching to two deep clears the span, forces cradles and keeps a lid', () => {
    const onChange = vi.fn();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', retention: 'flap_velcro', cell_span: 3 })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Cells deep/i), { target: { value: '2' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    const a = onChange.mock.calls[0][0];
    expect('retention' in a).toBe(false);
    expect(a).toMatchObject({ cells_deep: 2, cell_span: undefined, bottom_style: 'cradle' });
  });

  it('switching to two deep moves a Kydex wedge to bungee', () => {
    const onChange = vi.fn();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', retention: 'kydex_wedge' })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Cells deep/i), { target: { value: '2' } });
    expect(onChange.mock.calls[0][0]).toHaveProperty('retention', 'open_top_bungee');
  });

  it('switching to two deep keeps an allowed retention', () => {
    const onChange = vi.fn();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', retention: 'velcro_dot' })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Cells deep/i), { target: { value: '2' } });
    expect(onChange).toHaveBeenCalledWith({ cells_deep: 2, cell_span: undefined, bottom_style: 'cradle' });
  });

  it('two deep shows wrap and back height and hides the one-deep face controls', () => {
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', cells_deep: 2, retention: 'velcro_dot' })} errors={{}} onChange={vi.fn()} />);
    expect((screen.getByLabelText(/Wrap allowance/i) as HTMLInputElement).placeholder).toBe('0.5 default');
    expect((screen.getByLabelText(/Back height above pouch/i) as HTMLInputElement).placeholder).toBe('1 default');
    expect(screen.queryByLabelText(/Face per cell/i)).toBeNull();
    expect(screen.queryByLabelText(/Cell bottom/i)).toBeNull();
    expect(screen.queryByLabelText(/Cell span/i)).toBeNull();
    expect(screen.queryByLabelText(/Face end hem/i)).toBeNull();
    expect(screen.getByLabelText(/Back hem/i)).toBeTruthy();
  });

  it('back height and wrap edits go out as numbers, and clearing sends undefined', () => {
    const onChange = vi.fn();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', cells_deep: 2, retention: 'velcro_dot' })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Back height above pouch/i), { target: { value: '2.5' } });
    expect(onChange).toHaveBeenLastCalledWith({ back_height_above_pouch: 2.5 });
    cleanup();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', cells_deep: 2, retention: 'velcro_dot', back_height_above_pouch: 2.5 })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Back height above pouch/i), { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith({ back_height_above_pouch: undefined });
    fireEvent.change(screen.getByLabelText(/Wrap allowance/i), { target: { value: '0.75' } });
    expect(onChange).toHaveBeenLastCalledWith({ wrap_allowance: 0.75 });
  });

  it('back to one deep', () => {
    const onChange = vi.fn();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', cells_deep: 2, retention: 'velcro_dot' })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Cells deep/i), { target: { value: '1' } });
    expect(onChange).toHaveBeenCalledWith({ cells_deep: 1 });
  });

  it('leaving the card for the folded-T drops two deep', () => {
    const onChange = vi.fn();
    render(<ConstructionSection inputs={inputs({ construction: 'pleated_card', cells_deep: 2, cell_count: 2, retention: 'velcro_dot' })} errors={{}} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/^Construction$/i), { target: { value: 'folded_t' } });
    expect(onChange).toHaveBeenCalledWith({ construction: 'folded_t', cell_count: 1, cells_deep: 1 });
  });

  it('field errors show under the two-deep inputs', () => {
    render(
      <ConstructionSection
        inputs={inputs({ construction: 'pleated_card', cells_deep: 2, retention: 'velcro_dot' })}
        errors={{ back_height_above_pouch: 'too tall', wrap_allowance: 'too wide' }}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText('too tall')).toBeTruthy();
    expect(screen.getByText('too wide')).toBeTruthy();
  });
});

describe('RetentionSection — two deep', () => {
  it('enables the lid options and disables only the Kydex wedge two deep', () => {
    const { rerender } = render(
      <RetentionSection inputs={inputs({ construction: 'pleated_card', cells_deep: 2, retention: 'velcro_dot' })} errors={{}} onChange={vi.fn()} />,
    );
    const opt = (name: string) => (screen.getByRole('option', { name }) as HTMLOptionElement).disabled;
    expect(opt('Lid + Velcro')).toBe(false);
    expect(opt('Lid + snap')).toBe(false);
    expect(opt('Lid + side-release buckle')).toBe(false);
    expect(opt('Open top + bungee')).toBe(false);
    expect(opt('Open top + Kydex wedge')).toBe(true);
    rerender(<RetentionSection inputs={inputs({ construction: 'pleated_card', cells_deep: 1, retention: 'velcro_dot' })} errors={{}} onChange={vi.fn()} />);
    expect(opt('Open top + Kydex wedge')).toBe(false);
  });
});

describe('MagPouchPage — card build', () => {
  it('renders the derived summary and the cut list for a 4-cell card', () => {
    const project = makeDefaultMagPouchProject();
    project.inputs = { ...project.inputs, construction: 'pleated_card', cell_count: 4, retention: 'velcro_dot' };
    render(<MagPouchPage project={project} updateInputs={vi.fn()} resetProject={vi.fn()} importProject={vi.fn()} />);
    expect(screen.getByTestId('derived-summary').textContent).toContain('Pleated card, 4 cells');
    expect(screen.getByText(/Cut Pieces/i)).toBeTruthy();
    expect(screen.getAllByText(/Cradle strip/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Drainage$/)).toBeNull();
  });

  it('shows the Construction section and the Drainage section for the folded-T default', () => {
    const project = makeDefaultMagPouchProject();
    render(<MagPouchPage project={project} updateInputs={vi.fn()} resetProject={vi.fn()} importProject={vi.fn()} />);
    expect(screen.getAllByText(/Construction/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Drainage/i).length).toBeGreaterThan(0);
    expect(screen.getByTestId('derived-summary').textContent).toContain('Folded-T single');
  });
});
