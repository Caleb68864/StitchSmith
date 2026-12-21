import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { computeTeepee, DEFAULT_TEEPEE_INPUTS } from '../../../lib/teepee/model.js';
import type { TeepeeInputs, TeepeeModel } from '../../../lib/teepee/types.js';
import { buildTeepeeGroup, sceneObjectNames, type SceneOptions } from '../scene3d.js';

const ALL: SceneOptions = { showStove: true, showPerson: true, showCot: true, showTent: true };

function model(over: Partial<TeepeeInputs> = {}): TeepeeModel {
  const r = computeTeepee({ ...DEFAULT_TEEPEE_INPUTS, ...over });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r;
}

function child(g: THREE.Group, name: string): THREE.Object3D {
  const c = g.getObjectByName(name);
  if (!c) throw new Error(`no ${name}`);
  return c;
}

function bbox(g: THREE.Group, name: string): THREE.Box3 {
  g.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(child(g, name));
}

function colors(o: THREE.Object3D): number[] {
  const out: number[] = [];
  o.traverse((c) => {
    const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m?.color) out.push(m.color.getHex());
  });
  return out;
}

describe('buildTeepeeGroup', () => {
  it('names every object when all are on', () => {
    expect(sceneObjectNames(buildTeepeeGroup(model(), ALL))).toEqual(['cot', 'ground', 'person', 'pipe', 'stove', 'tent']);
  });

  it('switching one off removes it, and the pipe with the stove', () => {
    const m = model();
    expect(sceneObjectNames(buildTeepeeGroup(m, { ...ALL, showCot: false }))).toEqual(['ground', 'person', 'pipe', 'stove', 'tent']);
    expect(sceneObjectNames(buildTeepeeGroup(m, { ...ALL, showPerson: false }))).not.toContain('person');
    expect(sceneObjectNames(buildTeepeeGroup(m, { ...ALL, showTent: false }))).not.toContain('tent');
    const noStove = sceneObjectNames(buildTeepeeGroup(m, { ...ALL, showStove: false }));
    expect(noStove).not.toContain('stove');
    expect(noStove).not.toContain('pipe');
  });

  it('omits the pipe when pipe_diameter is 0', () => {
    expect(sceneObjectNames(buildTeepeeGroup(model({ pipe_diameter: 0 }), ALL))).not.toContain('pipe');
  });

  it('person is exactly person_height tall and stands on the floor', () => {
    const b = bbox(buildTeepeeGroup(model(), ALL), 'person');
    expect(b.min.y).toBeCloseTo(0, 3);
    expect(Math.abs(b.max.y - 1828.8)).toBeLessThanOrEqual(1);
    expect(b.max.z - b.min.z).toBeCloseTo(460, 0);
  });

  it('stove sits at plan (0, 609.6), i.e. scene (0, -, -609.6)', () => {
    const c = bbox(buildTeepeeGroup(model(), ALL), 'stove').getCenter(new THREE.Vector3());
    expect(Math.abs(c.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(c.z + 609.6)).toBeLessThanOrEqual(1);
  });

  it('tent is 2R wide and topHeight tall within 1%', () => {
    const m = model();
    const b = bbox(buildTeepeeGroup(m, ALL), 'tent');
    const R = m.cone.baseRadius;
    expect(Math.abs((b.max.z - b.min.z) / (2 * R) - 1)).toBeLessThan(0.01);
    expect(Math.abs((b.max.x - b.min.x) / (2 * R) - 1)).toBeLessThan(0.01);
    expect(Math.abs(b.max.y / m.cone.topHeight - 1)).toBeLessThan(0.01);
    expect(b.min.y).toBeCloseTo(0, 3);
  });

  it('an unfitting cot has a different colour from a fitting one', () => {
    const fit = model();
    const bad = model({ cot_offset: 3000 });
    expect(bad.fit.objects.find((o) => o.id === 'cot')!.fits).toBe(false);
    const a = colors(child(buildTeepeeGroup(fit, ALL), 'cot'));
    const b = colors(child(buildTeepeeGroup(bad, ALL), 'cot'));
    expect(a).not.toEqual(b);
    expect(b).toContain(0xd9480f);
  });

  it('cuts the door gap centred on +X in the lower band', () => {
    const m = model();
    const g = buildTeepeeGroup(m, ALL);
    const lower = child(g, 'tent').children.find((c) => c instanceof THREE.Mesh) as THREE.Mesh;
    const pos = lower.geometry.getAttribute('position');
    const half = (m.door.wedgeAngle * Math.PI) / 180 / 2;
    let hasMinusX = false;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      if (Math.hypot(x, z) < 1) continue;
      const ang = Math.atan2(z, x); // 0 = +X
      expect(Math.abs(ang)).toBeGreaterThanOrEqual(half - 1e-6);
      if (x < 0 && Math.abs(z) < 1) hasMinusX = true;
      if (x < 0 && Math.abs(ang) > Math.PI - 0.05) hasMinusX = true;
    }
    expect(hasMinusX).toBe(true);
  });

  it('a positive rotation.y turns local +X towards plan +y (scene -Z)', () => {
    const o = new THREE.Object3D();
    o.rotation.y = Math.PI / 2;
    o.updateMatrixWorld(true);
    const v = new THREE.Vector3(1, 0, 0).applyMatrix4(o.matrixWorld);
    expect(v.x).toBeCloseTo(0, 6);
    expect(v.z).toBeCloseTo(-1, 6);
    // and the built stove (bearing 90) has its length along scene Z
    const b = bbox(buildTeepeeGroup(model(), ALL), 'stove');
    expect(b.max.z - b.min.z).toBeCloseTo(406.4, 0);
    expect(b.max.x - b.min.x).toBeCloseTo(228.6, 0);
  });

  it('pipe rises through the apex above topHeight when throughApex', () => {
    const m = model({ stove_offset: 0, stove_length: 120 });
    expect(m.jack!.throughApex).toBe(true);
    const b = bbox(buildTeepeeGroup(m, ALL), 'pipe');
    expect(b.max.y).toBeGreaterThan(m.cone.topHeight);
  });

  it('pipe stands at the jack position', () => {
    const m = model();
    const c = bbox(buildTeepeeGroup(m, ALL), 'pipe').getCenter(new THREE.Vector3());
    expect(Math.abs(c.z + m.jack!.pipeOffset)).toBeLessThanOrEqual(1); // bearing 90
  });

  it('has no NaN positions across sector angles and an apex cut', () => {
    const cases: Array<Partial<TeepeeInputs>> = [
      { sector_angle: 120 }, { sector_angle: 180 }, { sector_angle: 240 }, { sector_angle: 330 },
      { apex_cut: 150 },
    ];
    for (const over of cases) {
      const g = buildTeepeeGroup(model(over), ALL);
      g.traverse((o) => {
        const geo = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
        const pos = geo?.getAttribute('position');
        if (!pos) return;
        for (let i = 0; i < pos.array.length; i++) {
          expect(Number.isNaN(pos.array[i]), JSON.stringify(over)).toBe(false);
        }
      });
    }
  });

  it('exposes bounds in userData', () => {
    const m = model();
    expect(buildTeepeeGroup(m, ALL).userData.bounds).toEqual({ radius: 1.25 * m.cone.baseRadius, height: m.cone.height });
  });
});

describe('footprints match the fit check', () => {
  const size = (g: THREE.Group, name: string): THREE.Vector3 => bbox(g, name).getSize(new THREE.Vector3());

  it('the cot lies across the radius: at bearing 270 its length runs along X', () => {
    const g = buildTeepeeGroup(model(), ALL);
    const s = size(g, 'cot');
    expect(s.x).toBeGreaterThan(DEFAULT_TEEPEE_INPUTS.cot_length - 60);
    expect(s.x).toBeLessThan(DEFAULT_TEEPEE_INPUTS.cot_length + 60);
    expect(s.z).toBeLessThan(DEFAULT_TEEPEE_INPUTS.cot_width + 60);
    const c = bbox(g, 'cot').getCenter(new THREE.Vector3());
    // Plan (0, -914.4) is scene z = +914.4.
    expect(c.x).toBeCloseTo(0, 0);
    expect(c.z).toBeCloseTo(DEFAULT_TEEPEE_INPUTS.cot_offset, 0);
  });

  it('the person turns with its bearing so the shoulders stay across the radius', () => {
    const at0 = size(buildTeepeeGroup(model({ person_offset: 300, person_bearing: 0 }), ALL), 'person');
    const at90 = size(buildTeepeeGroup(model({ person_offset: 300, person_bearing: 90 }), ALL), 'person');
    expect(at0.z).toBeCloseTo(460, -1);
    expect(at0.x).toBeLessThan(300);
    expect(at90.x).toBeCloseTo(460, -1);
    expect(at90.z).toBeLessThan(300);
  });
});
