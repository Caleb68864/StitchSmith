/**
 * Teepee 3D scene: a THREE.Group built from primitives. No React, no renderer, no DOM.
 *
 * Scene units are mm, Y is up. Plan (x, y) maps to scene (x, Y, -y): plan x is
 * towards the door (+X), plan y is to its left seen from above (-Z). A bearing
 * b is counter-clockwise from above, so a positive rotation about +Y takes an
 * object's local +X to plan bearing b.
 */
import * as THREE from 'three';
import { polar } from '../../lib/teepee/scene.js';
import type { ObjectFit, SceneObjectId, TeepeeModel } from '../../lib/teepee/types.js';

export interface SceneOptions {
  showStove: boolean;
  showPerson: boolean;
  showCot: boolean;
  showTent: boolean;
}

const rad = (d: number): number => (d * Math.PI) / 180;

const COLOR = {
  canvas: 0xc9b28a,
  ground: 0x6b7a5a,
  ring: 0x2f9e44,
  stove: 0x2b2b2b,
  pipe: 0x555555,
  jack: 0xb5651d,
  person: 0x3b6ea5,
  skin: 0xe0b48c,
  cotBed: 0x4a6b3a,
  cotLeg: 0x888888,
  misfit: 0xd9480f,
  seam: 0x7a6440,
} as const;

function std(color: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color });
}

/** A box spanning [x0,x1] × [y0,y1] × [z0,z1]. */
function box(
  mat: THREE.Material,
  x0: number, x1: number, y0: number, y1: number, z0: number, z1: number,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}

/** Vertical cylinder from y0 to y1 centred on the local Y axis. */
function post(mat: THREE.Material, radius: number, y0: number, y1: number, segments = 16): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, y1 - y0, segments), mat);
  m.position.y = (y0 + y1) / 2;
  return m;
}

function named(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

/** Place a group at a plan position, its local +X pointing along the given bearing. */
function placeAt(g: THREE.Group, offset: number, bearing: number, turn: boolean): void {
  const p = polar(offset, bearing);
  g.position.set(p.x, 0, -p.y);
  if (turn) g.rotation.y = rad(bearing);
}

function fitOf(model: TeepeeModel, id: SceneObjectId): ObjectFit | undefined {
  return model.fit.objects.find((o) => o.id === id);
}

function mainColor(model: TeepeeModel, id: SceneObjectId, normal: number): number {
  return fitOf(model, id)?.fits === false ? COLOR.misfit : normal;
}

function buildGround(model: TeepeeModel): THREE.Group {
  const g = named('ground');
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25 * model.cone.baseRadius, 64), std(COLOR.ground));
  disc.rotation.x = -Math.PI / 2;
  g.add(disc);
  const r = model.fit.standingRadius;
  if (r > 0) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(Math.max(0, r - 10), r + 10, 64), std(COLOR.ring));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 3;
    g.add(ring);
  }
  return g;
}

function buildTent(model: TeepeeModel): THREE.Group {
  const g = named('tent');
  const { cone, door } = model;
  const top = cone.topHeight;
  const yDoor = Math.min(door.height, top);
  const radiusAt = (y: number): number => cone.baseRadius * (1 - y / cone.height);
  const rDoor = radiusAt(yDoor);
  const gap = Math.min(Math.PI, Math.max(0, rad(door.wedgeAngle)));
  const material = (): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      color: COLOR.canvas, side: THREE.DoubleSide, transparent: true, opacity: 0.45, depthWrite: false,
    });

  // three measures theta from +Z towards +X, so +X is theta = pi/2.
  const lower = new THREE.Mesh(
    new THREE.CylinderGeometry(rDoor, cone.baseRadius, yDoor, 96, 1, true, Math.PI / 2 + gap / 2, 2 * Math.PI - gap),
    material(),
  );
  lower.position.y = yDoor / 2;
  g.add(lower);

  const upperHeight = top - yDoor;
  if (upperHeight > 1) {
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(cone.apexOpeningRadius, rDoor, upperHeight, 96, 1, true),
      material(),
    );
    upper.position.y = yDoor + upperHeight / 2;
    g.add(upper);
  }

  const seam = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(rDoor, yDoor, 0),
      new THREE.Vector3(cone.apexOpeningRadius, top, 0),
    ]),
    new THREE.LineBasicMaterial({ color: COLOR.seam }),
  );
  g.add(seam);
  return g;
}

function buildStove(model: TeepeeModel): THREE.Group {
  const i = model.inputs;
  const g = named('stove');
  placeAt(g, i.stove_offset, i.stove_bearing, true);
  const L = i.stove_length;
  const W = i.stove_width;
  const leg = i.stove_leg;
  const top = leg + i.stove_height;
  const body = std(mainColor(model, 'stove', COLOR.stove));
  const plateT = Math.min(4, L / 4);
  g.add(box(body, -L / 2 + plateT, L / 2, leg, top, -W / 2, W / 2));
  // Door plate on the end facing the tent centre (local -X).
  g.add(box(std(COLOR.pipe), -L / 2, -L / 2 + plateT, leg + i.stove_height * 0.1, top - i.stove_height * 0.1, -W / 2 + W * 0.15, W / 2 - W * 0.15));
  if (leg > 0) {
    const s = Math.min(25, L / 4, W / 4);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * (L / 2 - s / 2);
        const cz = sz * (W / 2 - s / 2);
        g.add(box(body, cx - s / 2, cx + s / 2, 0, leg, cz - s / 2, cz + s / 2));
      }
    }
  }
  return g;
}

function buildPipe(model: TeepeeModel): THREE.Group | null {
  const jack = model.jack;
  if (!jack) return null;
  const i = model.inputs;
  const g = named('pipe');
  placeAt(g, jack.pipeOffset, jack.bearing, false);
  const r = i.pipe_diameter / 2;
  const bottom = i.stove_leg + i.stove_height;
  const meet = jack.throughApex ? model.cone.topHeight : jack.height;
  const topY = Math.max(bottom + 1, meet + 450);
  g.add(post(std(COLOR.pipe), r, bottom, topY));
  g.add(post(std(COLOR.jack), r * 1.5, meet - 30, meet + 30));
  return g;
}

function buildPerson(model: TeepeeModel): THREE.Group {
  const i = model.inputs;
  const H = i.person_height;
  const g = named('person');
  // Turned to its bearing so the drawn footprint (shoulders across the radius) is the one the fit check uses.
  placeAt(g, i.person_offset, i.person_bearing, true);
  const body = std(mainColor(model, 'person', COLOR.person));
  const skin = std(COLOR.skin);
  const shoulder = 460;
  const depth = 250;
  const armW = 80;
  const legTop = 0.47 * H;
  const torsoTop = 0.82 * H;
  const headD = 0.13 * H;
  const half = shoulder / 2;
  const d = depth / 2;
  // Legs, one under each half of the torso.
  for (const s of [-1, 1]) {
    g.add(box(body, -d * 0.7, d * 0.7, 0, legTop, s > 0 ? 8 : -(half - armW), s > 0 ? half - armW : -8));
  }
  g.add(box(body, -d, d, legTop, torsoTop, -(half - armW), half - armW));
  // Arms hang from the shoulders at the outer edges.
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? half - armW : -half;
    g.add(box(body, -d * 0.4, d * 0.4, torsoTop - 0.33 * H, torsoTop, z0, z0 + armW));
  }
  // Neck up to the head, head at the very top.
  const neckTop = H - headD;
  g.add(post(skin, headD * 0.22, torsoTop, neckTop + headD * 0.1, 12));
  const head = new THREE.Mesh(new THREE.SphereGeometry(headD / 2, 16, 12), skin);
  head.position.y = H - headD / 2;
  g.add(head);
  return g;
}

function buildCot(model: TeepeeModel): THREE.Group {
  const i = model.inputs;
  const g = named('cot');
  placeAt(g, i.cot_offset, i.cot_bearing, true);
  const W = i.cot_width; // along the radius (local X)
  const L = i.cot_length; // across the radius (local Z)
  const h = i.cot_height;
  const slab = Math.min(40, h / 2);
  g.add(box(std(mainColor(model, 'cot', COLOR.cotBed)), -W / 2, W / 2, h - slab, h, -L / 2, L / 2));
  const legMat = std(COLOR.cotLeg);
  const t = Math.min(30, W / 4);
  for (const z of [-L / 2 + t, 0, L / 2 - t]) {
    for (const sx of [-1, 1]) {
      const cx = sx * (W / 2 - t);
      g.add(box(legMat, cx - t / 2, cx + t / 2, 0, h - slab, z - t / 2, z + t / 2));
    }
  }
  return g;
}

export function buildTeepeeGroup(model: TeepeeModel, options: SceneOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = 'teepee';
  group.add(buildGround(model));
  if (options.showTent) group.add(buildTent(model));
  if (options.showStove) {
    group.add(buildStove(model));
    const pipe = buildPipe(model);
    if (pipe) group.add(pipe);
  }
  if (options.showPerson) group.add(buildPerson(model));
  if (options.showCot) group.add(buildCot(model));
  group.userData.bounds = { radius: 1.25 * model.cone.baseRadius, height: model.cone.height };
  group.updateMatrixWorld(true);
  return group;
}

export function sceneObjectNames(group: THREE.Group): string[] {
  return group.children.map((c) => c.name).sort();
}
