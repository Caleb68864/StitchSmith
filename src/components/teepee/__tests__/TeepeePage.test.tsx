import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { TeepeePage } from '../TeepeePage.js';
import { TEEPEE_STORAGE_KEY } from '../../../state/useTeepeeCalculator.js';
import { SAVED_TARPS_STORAGE_KEY } from '../../../state/useSavedTarps.js';
import { computeTeepee, DEFAULT_TEEPEE_INPUTS, formatLength, MM_PER_FT, type TeepeeInputs } from '../../../lib/teepee/index.js';

const RESULT_IDS = [
  'result-diameter', 'result-height', 'result-wall-angle', 'result-floor-area',
  'result-radius', 'result-sector', 'result-pole', 'result-standing',
];

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '#/teepee');
});

const text = (id: string) => screen.getByTestId(id).textContent ?? '';
const setNumber = (label: RegExp, value: number) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value: String(value) } });
const pick = (title: string) => fireEvent.click(screen.getByRole('button', { name: title }));
const field = (card: string, name: string) => screen.getByTestId(card).querySelector(`[data-field="${name}"]`)?.textContent;
const byId = (id: string) => document.getElementById(id) as HTMLInputElement | null;
const ft = (n: number) => n * MM_PER_FT;

function saveTarps(...tarps: Array<[string, number, number]>) {
  localStorage.setItem(
    SAVED_TARPS_STORAGE_KEY,
    JSON.stringify({ version: 1, tarps: tarps.map(([label, w, l], i) => ({ id: `t${i}`, label, width: ft(w), length: ft(l) })) }),
  );
}

/** What the calculator itself gives for the defaults plus overrides, formatted as the cards show it. */
function expected(over: Partial<TeepeeInputs> = {}): { diameter: string; height: string } {
  const m = computeTeepee({ ...DEFAULT_TEEPEE_INPUTS, ...over });
  if (!m.ok) throw new Error('defaults must compute');
  return { diameter: formatLength(m.cone.diameter, 'ft', 'big'), height: formatLength(m.cone.height, 'ft', 'big') };
}

describe('goal picker', () => {
  it('shows three goal cards, no results and the My tarps panel', () => {
    render(<TeepeePage />);
    expect(screen.getByRole('heading', { name: 'Teepee calculator', level: 1 })).toBeTruthy();
    const picker = screen.getByTestId('goal-picker');
    for (const name of ['Use most of my tarp', 'Build to a size', 'Pick my own angle']) {
      expect(within(picker).getByRole('button', { name })).toBeTruthy();
    }
    expect(screen.queryByTestId('teepee-results')).toBeNull();
    expect(screen.queryByTestId('teepee-diagram')).toBeNull();
    expect(screen.queryByTestId('change-goal')).toBeNull();
    expect(screen.getByTestId('my-tarps')).toBeTruthy();
  });

  it('each goal shows only its own inputs', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    expect(byId('tarp_choice')).toBeTruthy();
    expect(byId('person_height')).toBeTruthy();
    expect(byId('sector_angle')).toBeNull();
    expect(byId('target_height')).toBeNull();
    expect(screen.getByTestId('tarp-options')).toBeTruthy();
    expect(screen.getByTestId('goal-line').textContent).toBe('Goal: Use most of my tarp');

    fireEvent.click(screen.getByTestId('change-goal'));
    expect(screen.getByTestId('goal-picker')).toBeTruthy();
    pick('Pick my own angle');
    expect(byId('sector_angle')).toBeTruthy();
    expect(byId('tarp_choice')).toBeTruthy();
    expect(byId('target_height')).toBeNull();
    expect(screen.queryByTestId('tarp-options')).toBeNull();
    // the collapsible keeps its own Person height here
    expect(byId('person_height')).toBeTruthy();

    fireEvent.click(screen.getByTestId('change-goal'));
    pick('Build to a size');
    expect(byId('target_height')).toBeTruthy();
    expect(byId('target_diameter')).toBeTruthy();
    expect(screen.getByLabelText(/^Floor width \(diameter\) \(/)).toBeTruthy();
    expect(byId('sector_angle')).toBeNull();
    expect(byId('tarp_choice')).toBeNull();
    expect(document.querySelectorAll('#person_height')).toHaveLength(1);
  });

  it('never duplicates the person height id in goal most', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    expect(document.querySelectorAll('#person_height')).toHaveLength(1);
    expect(screen.getByLabelText(/^Tallest person/)).toBe(byId('person_height'));
  });

  it('restores the stored goal on remount', () => {
    const first = render(<TeepeePage />);
    pick('Build to a size');
    first.unmount();
    window.history.replaceState(null, '', '#/teepee');
    render(<TeepeePage />);
    expect(screen.queryByTestId('goal-picker')).toBeNull();
    expect(byId('target_height')).toBeTruthy();
    expect(window.location.hash).toBe('#/teepee?goal=size');
  });

  it('lets a ?goal= hash win over the stored goal, and ignores an unknown one', () => {
    localStorage.setItem(TEEPEE_STORAGE_KEY, JSON.stringify({ version: 1, inputs: {}, goal: 'most' }));
    window.history.replaceState(null, '', '#/teepee?goal=size');
    const first = render(<TeepeePage />);
    expect(byId('target_height')).toBeTruthy();
    first.unmount();
    expect(JSON.parse(localStorage.getItem(TEEPEE_STORAGE_KEY)!).goal).toBe('size');

    localStorage.clear();
    window.history.replaceState(null, '', '#/teepee?goal=nonsense');
    render(<TeepeePage />);
    expect(screen.getByTestId('goal-picker')).toBeTruthy();
  });

  it('writes the goal to the hash and clears it with change goal', () => {
    render(<TeepeePage />);
    pick('Pick my own angle');
    expect(window.location.hash).toBe('#/teepee?goal=angle');
    fireEvent.click(screen.getByTestId('change-goal'));
    expect(window.location.hash).toBe('#/teepee');
    expect(JSON.parse(localStorage.getItem(TEEPEE_STORAGE_KEY)!).goal).toBeNull();
  });

  it('follows hashchange, and shows the picker when the goal is dropped', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    act(() => {
      window.history.replaceState(null, '', '#/teepee?goal=size');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(byId('target_height')).toBeTruthy();
    act(() => {
      window.history.replaceState(null, '', '#/teepee');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByTestId('goal-picker')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(TEEPEE_STORAGE_KEY)!).goal).toBeNull();
  });

  it('keeps the stored goal when the hash moves to another page', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    act(() => {
      window.history.replaceState(null, '', '#/');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(JSON.parse(localStorage.getItem(TEEPEE_STORAGE_KEY)!).goal).toBe('most');
  });
});

describe('goal angle (the v1 forward page)', () => {
  it('renders every result card with the defaults', () => {
    render(<TeepeePage />);
    pick('Pick my own angle');
    for (const id of RESULT_IDS) expect(screen.getByTestId(id)).toBeTruthy();
    expect(text('result-diameter')).toContain(expected().diameter);
    expect(text('result-height')).toContain(expected().height);
    // 16 × 20 ft at 240° with the default 6 in overlap
    expect(expected().diameter).toBe('13.17 ft (13′ 2″)');
    expect(expected().height).toBe('7.52 ft (7′ 6″)');
  });

  it('recomputes when the sector angle changes', () => {
    render(<TeepeePage />);
    pick('Pick my own angle');
    setNumber(/^Sector angle \(/, 180);
    expect(text('result-diameter')).toContain(expected({ sector_angle: 180 }).diameter);
    expect(text('result-height')).toContain(expected({ sector_angle: 180 }).height);
    expect(expected({ sector_angle: 180 }).height).toContain('8.71 ft');
  });

  it('has no Direction toggle', () => {
    render(<TeepeePage />);
    pick('Pick my own angle');
    expect(screen.queryByRole('button', { name: 'Tent → tarp' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tarp → tent' })).toBeNull();
  });

  it('switches display units', () => {
    render(<TeepeePage />);
    pick('Pick my own angle');
    fireEvent.click(screen.getByRole('button', { name: 'm' }));
    expect(text('result-diameter')).toContain('4.02 m');
  });

  it('draws the cut diagram and the marking steps', () => {
    render(<TeepeePage />);
    pick('Pick my own angle');
    expect(screen.getByTestId('teepee-diagram').querySelector('svg [data-part="sector"]')).toBeTruthy();
    expect(within(screen.getByTestId('teepee-steps')).getAllByRole('listitem').length).toBeGreaterThanOrEqual(8);
  });

  it('shows an error and hides the results for a zero tarp width, then resets and keeps the goal', () => {
    render(<TeepeePage />);
    pick('Pick my own angle');
    setNumber(/^Tarp width/, 0);
    expect(screen.queryByTestId('teepee-results')).toBeNull();
    expect(screen.getByTestId('warnings-panel').textContent).toMatch(/tarp width/i);
    fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
    expect(text('result-diameter')).toContain(expected().diameter);
    expect(byId('sector_angle')).toBeTruthy();
  });
});

describe('tarp picker', () => {
  it('fills both sides from a standard size and reads Other size for a typed one', () => {
    render(<TeepeePage />);
    pick('Pick my own angle');
    const select = screen.getByLabelText('Tarp') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'us-8x10' } });
    expect(byId('tarp_width')!.value).toBe('8');
    expect(byId('tarp_length')!.value).toBe('10');
    expect(select.selectedOptions[0].textContent).toBe('8 × 10 ft');
    setNumber(/^Tarp width/, 8.3);
    expect(select.selectedOptions[0].textContent).toBe('Other size');
    expect(select.options[select.options.length - 1].textContent).toBe('Other size');
  });

  it('lists saved tarps first as My tarp: …, and choosing one fills the fields', () => {
    saveTarps(['brown', 11, 13]);
    render(<TeepeePage />);
    pick('Pick my own angle');
    const select = screen.getByLabelText('Tarp') as HTMLSelectElement;
    expect(select.options[0].textContent).toBe('My tarp: brown');
    fireEvent.change(select, { target: { value: select.options[0].value } });
    expect(byId('tarp_width')!.value).toBe('11');
    expect(byId('tarp_length')!.value).toBe('13');
    expect(select.selectedOptions[0].textContent).toBe('My tarp: brown');
  });
});

describe('goal most: option cards', () => {
  it('shows the literal numbers for 16 × 20 ft, 6 in overlap and a 6 ft person', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    const got = (card: string) => ['angle', 'diameter', 'height', 'area', 'waste'].map((f) => field(card, f));
    expect(got('option-biggest-floor')).toEqual(['298.0°', '14.1 ft (14′ 1″)', '4.95 ft (4′ 11″)', '156.2 sq ft', '39.7 %']);
    expect(got('option-tallest')).toEqual(['180.0°', '9.84 ft (9′ 10″)', '8.71 ft (8′ 8″)', '76.1 sq ft', '50.9 %']);
    expect(got('option-standing')).toEqual(['254.0°', '13.94 ft (13′ 11″)', '7.16 ft (7′ 2″)', '152.5 sq ft', '30.9 %']);
  });

  it('gives each card a title, a note, a thumbnail without text and a Use this button', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    for (const [id, title] of [['biggest-floor', 'Biggest floor'], ['tallest', 'Tallest'], ['standing', 'Best standing room']]) {
      const card = screen.getByTestId(`option-${id}`);
      expect(within(card).getByRole('heading', { name: title })).toBeTruthy();
      expect(within(card).getByRole('button', { name: `Use this: ${title}` })).toBeTruthy();
      const thumb = card.querySelector('[aria-hidden="true"] svg');
      expect(thumb).toBeTruthy();
      expect(thumb!.querySelector('text')).toBeNull();
    }
  });

  it('selects no card at the default angle and says which cut is showing', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    for (const id of ['biggest-floor', 'tallest', 'standing']) {
      expect(screen.getByTestId(`option-${id}`).getAttribute('data-selected')).toBe('false');
    }
    expect(text('showing-line')).toBe('Showing the 240.0° cut. Pick an option above to load it.');
    expect(text('result-diameter')).toContain(expected().diameter);
  });

  it('Use this: Tallest loads the 180° cut into the results', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    pick('Use this: Tallest');
    expect(text('result-diameter')).toContain('9.84 ft');
    expect(screen.getByTestId('option-tallest').getAttribute('data-selected')).toBe('true');
    expect(screen.getByTestId('option-biggest-floor').getAttribute('data-selected')).toBe('false');
    expect(text('showing-line')).toBe('Showing: Tallest (180.0°).');
    expect(within(screen.getByTestId('option-tallest')).getByRole('button', { name: 'Use this: Tallest' }).textContent).toBe('Showing');
  });

  it('changing Tallest person changes the standing option', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    expect(field('option-standing', 'angle')).toBe('254.0°');
    setNumber(/^Tallest person/, 7);
    const angle = field('option-standing', 'angle');
    expect(angle).not.toBe('254.0°');
    expect(angle).toMatch(/°$/);
  });

  it('disables the standing card when the tarp is too small', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    setNumber(/^Tarp width/, 6);
    setNumber(/^Tarp length/, 8);
    const card = screen.getByTestId('option-standing');
    expect((within(card).getByRole('button', { name: 'Use this: Best standing room' }) as HTMLButtonElement).disabled).toBe(true);
    expect(card.textContent).toContain('This tarp is too small to stand in at 6 ft');
    expect(card.querySelector('[data-field]')).toBeNull();
  });

  it('forces a single tarp even when more were stored', () => {
    localStorage.setItem(TEEPEE_STORAGE_KEY, JSON.stringify({ version: 1, inputs: { tarp_count: 2 }, goal: 'most' }));
    render(<TeepeePage />);
    expect(field('option-tallest', 'diameter')).toBe('9.84 ft (9′ 10″)');
    expect(text('result-diameter')).toContain(expected().diameter);
  });
});

describe('goal size', () => {
  it('computes the plan for Height 7 ft and Floor width 8 ft', () => {
    render(<TeepeePage />);
    pick('Build to a size');
    setNumber(/^Height \(/, 7);
    setNumber(/^Floor width \(diameter\) \(/, 8);
    expect(text('result-radius')).toContain('8.06 ft');
    expect(screen.getByTestId('teepee-plan')).toBeTruthy();
  });

  it('shows the hint when no tarps are saved', () => {
    render(<TeepeePage />);
    pick('Build to a size');
    setNumber(/^Height \(/, 7);
    setNumber(/^Floor width \(diameter\) \(/, 8);
    expect(screen.getByTestId('teepee-plan').textContent).toContain('Save a tarp under My tarps to check it here.');
    expect(screen.queryByTestId('saved-tarp-checks')).toBeNull();
  });

  it('checks saved tarps and applies a fitting one with Use this tarp', () => {
    saveTarps(['16x20 brown', 16, 20], ['small', 10, 12]);
    render(<TeepeePage />);
    pick('Build to a size');
    setNumber(/^Height \(/, 7);
    setNumber(/^Floor width \(diameter\) \(/, 8);
    const checks = screen.getByTestId('saved-tarp-checks');
    expect(checks.textContent).toContain('16x20 brown: works, 58.6 % spare');
    expect(checks.textContent).toContain('small: too small by 49.49 in on the long side');
    expect(within(checks).queryByRole('button', { name: 'Use this tarp: small' })).toBeNull();

    fireEvent.click(within(checks).getByRole('button', { name: 'Use this tarp: 16x20 brown' }));
    expect(screen.queryByTestId('teepee-plan')).toBeNull();
    expect(byId('sector_angle')).toBeTruthy();
    expect(byId('tarp_width')!.value).toBe('16');
    expect(byId('tarp_length')!.value).toBe('20');
    const d = parseFloat(/([\d.]+) ft/.exec(text('result-diameter'))![1]);
    expect(d).toBeGreaterThanOrEqual(8);
    expect(window.location.hash).toBe('#/teepee?goal=angle');
    expect(JSON.parse(localStorage.getItem(TEEPEE_STORAGE_KEY)!).goal).toBe('angle');
  });

  it('names both short sides, or the short side alone', () => {
    saveTarps(['narrow', 8, 16], ['wide', 12, 12.5]);
    render(<TeepeePage />);
    pick('Build to a size');
    setNumber(/^Height \(/, 7);
    setNumber(/^Floor width \(diameter\) \(/, 8);
    const t = text('saved-tarp-checks');
    expect(t).toContain('narrow: too small by 1.49 in on the long side and 2.57 in on the short side');
    expect(t).toMatch(/wide: too small by [\d.]+ in on the long side/);
  });

  it('still plans with a standard tarp and applies it', () => {
    render(<TeepeePage />);
    pick('Build to a size');
    setNumber(/^Floor width \(diameter\) \(/, 12);
    setNumber(/^Height \(/, 8);
    const plan = screen.getByTestId('teepee-plan');
    expect(plan.textContent).toContain('16 × 20 ft');
    fireEvent.click(within(plan).getByRole('button', { name: 'Use this tarp: 16 × 20 ft' }));
    expect(byId('sector_angle')).toBeTruthy();
    const d = parseFloat(/([\d.]+) ft/.exec(text('result-diameter'))![1]);
    expect(d).toBeGreaterThanOrEqual(12);
  });
});

describe('My tarps panel', () => {
  const openPanel = () => fireEvent.click(screen.getByRole('button', { name: /^My tarps/ }));

  it('adds, lists and removes a tarp from the picker page', () => {
    render(<TeepeePage />);
    const panel = screen.getByTestId('my-tarps');
    expect(panel.textContent).toContain('No tarps saved yet.');
    const save = screen.getByRole('button', { name: 'Save tarp' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Label'), { target: { value: ' brown ' } });
    fireEvent.change(screen.getByLabelText(/^Width/), { target: { value: '20' } });
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/^Length/), { target: { value: '16' } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    const rows = screen.getAllByTestId('saved-tarp');
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('brown');
    expect(rows[0].textContent).toContain('16 ft × 20 ft');
    expect((screen.getByLabelText('Label') as HTMLInputElement).value).toBe('');
    expect(byId('new_tarp_width')!.value).toBe('');
    expect(byId('new_tarp_length')!.value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Remove brown' }));
    expect(screen.queryAllByTestId('saved-tarp')).toHaveLength(0);
    expect(screen.getByTestId('my-tarps').textContent).toContain('No tarps saved yet.');
  });

  it('saves the tarp above in goal most, with a default label from the size', () => {
    render(<TeepeePage />);
    pick('Use most of my tarp');
    openPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Save the tarp above' }));
    expect(screen.getByTestId('saved-tarp').textContent).toContain('16 × 20 ft');
    // and it now heads the tarp picker
    expect((screen.getByLabelText('Tarp') as HTMLSelectElement).options[0].textContent).toBe('My tarp: 16 × 20 ft');
  });

  it('has no Save the tarp above on the picker page or in goal size', () => {
    render(<TeepeePage />);
    expect(screen.queryByRole('button', { name: 'Save the tarp above' })).toBeNull();
    pick('Build to a size');
    openPanel();
    expect(screen.queryByRole('button', { name: 'Save the tarp above' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save tarp' })).toBeTruthy();
  });

  it('adds in metres when the display units are metric', () => {
    render(<TeepeePage />);
    pick('Pick my own angle');
    fireEvent.click(screen.getByRole('button', { name: 'm' }));
    openPanel();
    fireEvent.change(screen.getByLabelText(/^Width/), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText(/^Length/), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save tarp' }));
    expect(screen.getByTestId('saved-tarp').textContent).toContain('4 × 5 m');
  });
});

describe('planned radius (Use this tarp)', () => {
  const seed = (cut_radius: number) =>
    localStorage.setItem(TEEPEE_STORAGE_KEY, JSON.stringify({ version: 1, goal: 'angle', inputs: { ...DEFAULT_TEEPEE_INPUTS, cut_radius } }));

  it('shows the planned-radius note while the cap bites, and an angle preset (worked out for the whole tarp) lifts it', () => {
    seed(ft(6));
    render(<TeepeePage />);
    expect(screen.getByTestId('planned-radius')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Whole tarp' }));
    expect(screen.queryByTestId('planned-radius')).toBeNull();
  });

  it('does not claim a planned radius when the tarp is too small to reach it', () => {
    seed(ft(60));
    render(<TeepeePage />);
    expect(screen.queryByTestId('planned-radius')).toBeNull();
  });
});
