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
