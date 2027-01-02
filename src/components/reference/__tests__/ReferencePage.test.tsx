import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ReferencePage } from '../ReferencePage.js';
import { ConstructionSteps } from '../../shared/ConstructionSteps.js';

beforeEach(() => { window.history.replaceState(null, '', '#/reference'); localStorage.clear(); });

describe('ReferencePage', () => {
  it('opens the topic in the hash and follows a hash change', () => {
    window.history.replaceState(null, '', '#/reference?topic=velcro');
    render(<ReferencePage />);
    expect(screen.getByRole('heading', { level: 2, name: 'Sewing Velcro' })).toBeTruthy();
    act(() => {
      window.history.replaceState(null, '', '#/reference?topic=webbing');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Webbing and tape types' })).toBeTruthy();
    expect(screen.getByText('6,000 lb')).toBeTruthy();
  });

  it('keeps FAA citations as they were and lists the topic\'s sources in the footer', () => {
    window.history.replaceState(null, '', '#/reference?topic=velcro');
    render(<ReferencePage />);
    expect(screen.getAllByText('(p. 7-44)').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('army-note')).toBeNull();
    const sources = within(screen.getByRole('list', { name: 'Sources for this topic' }));
    expect(sources.getAllByRole('link')).toHaveLength(1);
    expect(sources.getByRole('link', { name: /Parachute Rigger Handbook/ }).getAttribute('href')).toMatch(/faa\.gov/);
    expect(screen.getByText(/military canvas, webbing and clothing repair/)).toBeTruthy();
  });

  it('draws the box-X order with a numbered list as its text equivalent', () => {
    window.history.replaceState(null, '', '#/reference?topic=stitch-patterns');
    render(<ReferencePage />);
    const svg = screen.getByTestId('box-x-diagram');
    expect([...svg.querySelectorAll('[data-leg]')].map((e) => e.getAttribute('data-leg'))).toEqual(['UR-LR', 'LR-LL', 'LL-UL', 'UL-UR', 'UR-LL', 'LL-UL', 'UL-LR', 'LR-UR']);
    expect(svg.querySelectorAll('[data-tag]')).toHaveLength(6);
    const list = document.getElementById(svg.getAttribute('aria-describedby')!)!;
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByText('(Army TM 4-42.21, p. 13-5)')).toBeTruthy();
    expect(screen.getByTestId('army-note').textContent).toMatch(/cotton duck/);
    expect(within(screen.getByRole('list', { name: 'Sources for this topic' })).getByRole('link', { name: /TM 4-42\.21/ })).toBeTruthy();
  });

  it('sets the clothing bar tack beside the parachute one, each with its source', () => {
    window.history.replaceState(null, '', '#/reference?topic=stitch-patterns');
    render(<ReferencePage />);
    const table = screen.getByRole('table', { name: /Bar tack sizes/ });
    const small = within(table).getByText('3/8" x 1/8"').closest('tr')!;
    expect(small.textContent).toContain('28');
    expect(small.textContent).toContain('Army TM 10-8400-201-23&P, p. 0015-4');
    const big = within(table).getByText('1" long').closest('tr')!;
    expect(big.textContent).toContain('42');
    expect(big.textContent).toContain('FAA rigger handbook, p. 7-46, 7-82');
  });

  it('filters topics and says when nothing matches', () => {
    render(<ReferencePage />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'bobbin' } });
    expect(screen.getByRole('link', { name: 'Fix a bad stitch' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Sewing Velcro' })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzqq' } });
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });

  it('strap calculator adds folds and stops, and rejects a negative', () => {
    window.history.replaceState(null, '', '#/reference?topic=strap-ends');
    render(<ReferencePage />);
    expect(screen.getByRole('status').textContent).toContain('Cut 21.25"');
    fireEvent.change(screen.getByLabelText('Ends with a folded stop'), { target: { value: '1' } });
    expect(screen.getByRole('status').textContent).toContain('Cut 24.75"');
    fireEvent.change(screen.getByLabelText('Finished length (in)'), { target: { value: '-4' } });
    expect(screen.getByRole('status').textContent).toMatch(/0 or more/);
  });
});

describe('buckle tab calculator', () => {
  const open = () => { window.history.replaceState(null, '', '#/reference?topic=buckle-tabs'); render(<ReferencePage />); };
  const status = () => screen.getByRole('status').textContent ?? '';

  it('works out each fold type for a 2" tab', () => {
    open();
    expect(status()).toContain('Cut 4" each');
    expect((screen.getByLabelText(/Overlap, type 3 only/) as HTMLInputElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Fold type'), { target: { value: '3' } });
    expect(status()).toContain('Cut 5.5" each (the manual allows 5" to 6")');
    fireEvent.change(screen.getByLabelText(/Overlap, type 3 only/), { target: { value: '2' } });
    expect(status()).toContain('Cut 6" each');
    fireEvent.change(screen.getByLabelText('Fold type'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('How many tabs'), { target: { value: '3' } });
    expect(status()).toContain('Cut 8" each. 3 tabs take 24" of webbing.');
  });

  it('shows a message for zero and negative lengths', () => {
    open();
    fireEvent.change(screen.getByLabelText(/Finished tab length/), { target: { value: '0' } });
    expect(status()).toBe('Enter a finished length above 0.');
    fireEvent.change(screen.getByLabelText(/Finished tab length/), { target: { value: '-2' } });
    expect(status()).toBe('Enter a finished length above 0.');
  });

  it('explains a chape, says it is not a strap end, and links to strap ends', () => {
    open();
    expect(screen.getByText(/A chape is a webbing tab that holds a buckle or ring/)).toBeTruthy();
    expect(screen.getByText(/It is not a strap end/)).toBeTruthy();
    expect(within(screen.getByRole('article')).getByRole('link', { name: 'Strap ends and cut length' }).getAttribute('href')).toBe('#/reference?topic=strap-ends');
    expect(screen.getByTestId('army-note')).toBeTruthy();
  });
});

describe('thread tension pictures', () => {
  it('shows three labelled drawings, each with a text equivalent', () => {
    window.history.replaceState(null, '', '#/reference?topic=thread-tension');
    render(<ReferencePage />);
    for (const [id, see, fix] of [
      ['balanced', 'Threads lock in the middle of the fabric', 'Leave it'],
      ['needle-tight', 'Needle thread lies straight along the top', 'Loosen needle tension first'],
      ['bobbin-tight', 'Bobbin thread lies straight along the underside', 'Tighten needle tension first'],
    ]) {
      const fig = screen.getByTestId(`tension-${id}`);
      const img = within(fig).getByRole('img');
      expect(img.getAttribute('aria-label')).toContain(see);
      expect(img.getAttribute('aria-label')).toContain(fix);
      expect(within(fig).getByText(new RegExp(see))).toBeTruthy();
      expect(within(fig).getByText(new RegExp(fix))).toBeTruthy();
      // Told apart without colour: a dash on the bobbin thread and a word on each.
      expect(fig.querySelector('[data-thread="bobbin"]')!.getAttribute('stroke-dasharray')).toBeTruthy();
      expect(fig.querySelector('[data-thread="needle"]')!.getAttribute('stroke-dasharray')).toBeNull();
      expect(img.textContent).toContain('needle');
      expect(img.textContent).toContain('bobbin');
    }
    expect(screen.getByText('Needle thread (solid line)')).toBeTruthy();
    expect(screen.getByText('Bobbin thread (dashed line)')).toBeTruthy();
    expect(screen.queryByText(/bird/i)).toBeNull();
    expect(within(screen.getByRole('article')).getByRole('link', { name: 'Fix a bad stitch' })).toBeTruthy();
  });

  it('is found by searching for loops or bird nest', () => {
    render(<ReferencePage />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'bird nest' } });
    expect(screen.getByRole('link', { name: 'Thread tension, by picture' })).toBeTruthy();
  });
});

describe('patch calculator', () => {
  const open = () => { window.history.replaceState(null, '', '#/reference?topic=patching'); render(<ReferencePage />); };
  const status = () => screen.getByRole('status').textContent ?? '';
  const set = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it('starts on nylon with the handbook answer', () => {
    open();
    expect((screen.getByLabelText('Fabric') as HTMLSelectElement).value).toBe('nylon');
    expect(status()).toContain('Cut a 7" square for a 6" finished patch.');
    expect(screen.getByTestId('patch-source').textContent).toBe('Nylon ripstop figures: p. 7-18.');
  });

  it('changes the answer with the fabric and says when a figure is the Army\'s', () => {
    open();
    set('Fabric', 'canvas');
    set('Damage width (in)', '3');
    set('Damage height (in)', '3');
    expect(status()).toContain('Cut an 8.5" square for a 7" finished patch. Turn 3/4" under on every edge and stitch 1/8" from the fold.');
    expect(screen.getByTestId('patch-source').textContent).toMatch(/Army TM 4-42\.21, p\. 9-2, 9-3\..*cotton duck/);
    set('Fabric', 'clothing');
    set('Damage width (in)', '1');
    set('Damage height (in)', '0.5');
    expect(status()).toContain('Cut 6" x 5.5" for a 5" x 4.5" finished patch.');
    set('Damage height (in)', '-1');
    expect(status()).toMatch(/0 or more/);
  });
});

describe('ConstructionSteps links', () => {
  const s = (id: string, body: string) => ({ id, title: id, body, dependsOn: [], refsPieces: [] });
  it('links a topic once and shows the stitch guide', () => {
    render(<ConstructionSteps steps={[s('a', 'Box-X the tab.'), s('b', 'Box-X the other tab.')]} />);
    expect(screen.getAllByRole('link', { name: /How to: Box-X/ })).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'Stitch guide' })).toBeTruthy();
  });
  it('stays quiet for plain sewing', () => {
    render(<ConstructionSteps steps={[s('a', 'Sew the side seam.')]} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Stitch guide' })).toBeNull();
  });
});
