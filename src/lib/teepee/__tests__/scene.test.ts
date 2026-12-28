import { describe, expect, it } from 'vitest';
import { coneFromSector } from '../cone.js';
import { joinSheets, layoutSector } from '../layout.js';
import { maxCutRadius } from '../cone.js';
import { DEFAULT_TEEPEE_INPUTS as D } from '../model.js';
import { doorFor, jackFor, objectFit, polar, sceneFit } from '../scene.js';

const none = { hem: 0, overlap: 0, apexCut: 0 };
const cone = coneFromSector(3048, 240, none)!;
const sheet = joinSheets(D.tarp_width, D.tarp_length, 1, 'long', 12.7);
const layout = layoutSector(sheet, 3048, 240, maxCutRadius(sheet.long, sheet.short, 240));

describe('polar', () => {
  it('converts offset and bearing', () => {
    expect(polar(100, 0)).toEqual({ x: 100, y: 0 });
    const p = polar(100, 90);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.y).toBeCloseTo(100, 9);
  });
});

describe('doorFor', () => {
  it('matches the default door', () => {
    const d = doorFor(cone, 1219.2, 762);
    expect(d.height).toBeCloseTo(1219.2, 6);
    expect(d.slantHeight).toBeCloseTo(1635.728, 2);
    expect(d.topFromApex).toBeCloseTo(1412.272, 2);
    expect(d.wedgeAngle).toBeCloseTo(21.486, 2);
    expect(d.topWidth).toBeCloseTo(353.068, 2);
  });
  it('clamps the height to 90 percent of the cone', () => {
    expect(doorFor(cone, 99999, 762).height).toBeCloseTo(0.9 * cone.height, 6);
  });
});

describe('objectFit and sceneFit', () => {
  it('matches default clearances', () => {
    const f = sceneFit(cone, D);
    const by = Object.fromEntries(f.objects.map((o) => [o.id, o]));
    expect(by.stove.clearance).toBeCloseTo(631.844, 2);
    expect(by.stove.fits).toBe(true);
    expect(by.person.clearance).toBeCloseTo(94.67, 2);
    expect(by.person.fits).toBe(true);
    expect(by.cot.clearance).toBeCloseTo(41.718, 2);
    expect(by.cot.fits).toBe(true);
    expect(f.standingRadius).toBeCloseTo(351.55, 2);
  });
  it('uses the right footprints', () => {
    const f = sceneFit(cone, D);
    const by = Object.fromEntries(f.objects.map((o) => [o.id, o]));
    expect(by.stove.radial).toBe(406.4);
    expect(by.stove.tangential).toBe(228.6);
    expect(by.stove.top).toBeCloseTo(406.4, 9);
    expect(by.person.radial).toBe(280);
    expect(by.person.tangential).toBe(460);
    expect(by.cot.radial).toBe(680);
    expect(by.cot.tangential).toBe(1900);
    expect(by.stove.center.y).toBeCloseTo(609.6, 6);
  });
  it('flags an object that pokes through or is too close', () => {
    const o = objectFit(cone, 'cot', 3000, 0, 680, 1900, 450, 0);
    expect(o.clearance).toBeLessThan(0);
    expect(o.fits).toBe(false);
    const s = objectFit(cone, 'stove', 609.6, 90, 406.4, 228.6, 406.4, 700);
    expect(s.fits).toBe(false);
  });
  it('gives zero standing radius in a low tent', () => {
    const low = coneFromSector(1000, 300, none)!;
    expect(sceneFit(low, D).standingRadius).toBe(0);
  });
});

describe('jackFor', () => {
  it('matches the defaults', () => {
    const j = jackFor(cone, layout, D)!;
    expect(j.throughApex).toBe(false);
    expect(j.pipeOffset).toBeCloseTo(736.6, 6);
    expect(j.height).toBeCloseTo(1448.301, 2);
    expect(j.slantFromApex).toBeCloseTo(1104.9, 3);
    expect(j.holeMinor).toBeCloseTo(127, 6);
    expect(j.holeMajor).toBeCloseTo(190.5, 2);
    expect(j.patchSize).toBe(457.2);
    expect(j.sheetPoint!.x).toBeCloseTo(4004.871, 2);
    expect(j.sheetPoint!.y).toBeCloseTo(2076.45, 2);
    expect(j.bearing).toBe(90);
  });
  it('is null with no pipe or a stove outside the tent', () => {
    expect(jackFor(cone, layout, { ...D, pipe_diameter: 0 })).toBeNull();
    expect(jackFor(cone, layout, { ...D, stove_offset: 5000 })).toBeNull();
  });
  it('goes through the apex for a central stove', () => {
    const j = jackFor(cone, layout, { ...D, stove_offset: 0, stove_length: 100 })!;
    expect(j.throughApex).toBe(true);
    expect(j.pipeOffset).toBe(0);
    expect(j.height).toBe(cone.height);
    expect(j.slantFromApex).toBe(0);
    expect(j.sheetPoint).toBeNull();
  });
  it('treats a pipe inside the cut-away apex disc as through the apex', () => {
    const cut = coneFromSector(3048, 240, { hem: 0, overlap: 0, apexCut: 600 })!;
    const inputs = { ...D, stove_offset: 0, apex_cut: 600 };
    const j = jackFor(cut, layout, inputs)!;
    // pipe offset 127 mm is past one pipe diameter (76.2) but inside the 600 mm cut's opening radius
    expect(j.pipeOffset).toBeLessThan(cut.apexOpeningRadius);
    expect(j.pipeOffset).toBeGreaterThan(inputs.pipe_diameter);
    expect(j.throughApex).toBe(true);
    expect(j.sheetPoint).toBeNull();
  });
  it('keeps a jack when the pipe wall reaches past the apex opening', () => {
    const cut = coneFromSector(3048, 240, { hem: 0, overlap: 0, apexCut: 600 })!;
    // pipe centre 397 mm out: inside the 400 mm opening, but the pipe wall and clearance are not
    const j = jackFor(cut, layout, { ...D, stove_offset: 270, apex_cut: 600 })!;
    expect(j.pipeOffset).toBeLessThan(cut.apexOpeningRadius);
    expect(j.throughApex).toBe(false);
  });
  it('uses a bigger patch for a fat pipe', () => {
    const j = jackFor(cone, layout, { ...D, pipe_diameter: 300 })!;
    expect(j.patchSize).toBeCloseTo(j.holeMajor + 150, 6);
  });
});

describe('doorFor with an apex cut', () => {
  it('never puts the door top above the fabric', async () => {
    const { coneFromSector } = await import('../cone.js');
    const { doorFor: door } = await import('../scene.js');
    const cone = coneFromSector(3048, 240, { hem: 0, overlap: 0, apexCut: 2000 })!;
    const d = door(cone, 5000, 762);
    expect(d.height).toBeCloseTo(cone.topHeight, 6);
    expect(d.topFromApex).toBeGreaterThanOrEqual(2000 - 1e-6);
  });
});
