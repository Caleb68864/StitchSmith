import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { formatLength } from '../../lib/teepee/format.js';
import type { ObjectFit, TeepeeModel } from '../../lib/teepee/types.js';
import { buildTeepeeGroup, sceneObjectNames } from './scene3d.js';

interface Bounds { radius: number; height: number }

interface SceneHandles {
  holder: THREE.Group;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  resize: () => void;
}

/** Remove and dispose everything in a group (geometries and materials both). */
function disposeChildren(group: THREE.Group): void {
  while (group.children.length) {
    const c = group.children.pop()!;
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose?.();
    });
  }
}

const changedOver25 = (a: number, b: number): boolean => Math.abs(a - b) > 0.25 * Math.max(a, b, 1e-9);

function fitLine(o: ObjectFit, model: TeepeeModel): string {
  const units = model.inputs.units;
  const label = o.id.charAt(0).toUpperCase() + o.id.slice(1);
  if (o.clearance < 0) {
    return `${label}: pokes through by ${formatLength(-o.clearance, units, 'small')}`;
  }
  if (o.id === 'stove') {
    const need = formatLength(model.inputs.stove_clearance, units, 'small');
    const gap = formatLength(o.clearance, units, 'small');
    return o.fits
      ? `${label}: clear by ${gap} (needs ${need})`
      : `${label}: too close, only ${gap} clear (needs ${need})`;
  }
  return `${label}: clear by ${formatLength(o.clearance, units, 'small')}`;
}

export function TeepeeScene({ model, height = 460 }: { model: TeepeeModel; height?: number }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const handlesRef = useRef<SceneHandles | null>(null);
  const heightRef = useRef(height);
  heightRef.current = height;
  const boundsRef = useRef<Bounds | null>(null);
  const framedRef = useRef<Bounds | null>(null);
  const [noWebGL, setNoWebGL] = useState(false);
  const [showTent, setShowTent] = useState(true);
  const [showStove, setShowStove] = useState(true);
  const [showPerson, setShowPerson] = useState(true);
  const [showCot, setShowCot] = useState(true);
  const [objects, setObjects] = useState<string[]>([]);

  const frame = useCallback((b: Bounds) => {
    const h = handlesRef.current;
    if (!h) return;
    const d = 3.1 * Math.max(b.radius, b.height);
    h.controls.target.set(0, b.height / 2, 0);
    h.camera.position.set(d * 0.75, b.height / 2 + d * 0.35, d * 0.6);
    h.camera.near = 50;
    h.camera.far = 200000;
    h.camera.updateProjectionMatrix();
    h.controls.update();
    framedRef.current = b;
  }, []);

  // Renderer, camera, controls and lights: once per mount.
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setNoWebGL(true);
      return;
    }
    const width = mount.clientWidth || 600;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, heightRef.current);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.maxWidth = '100%';
    renderer.domElement.style.display = 'block';
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / heightRef.current, 50, 200000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    // The wheel belongs to the page until the user engages the viewer.
    controls.enableZoom = false;
    const engage = () => { controls.enableZoom = true; };
    const release = () => { controls.enableZoom = false; };
    renderer.domElement.addEventListener('pointerdown', engage);
    mount.addEventListener('pointerleave', release);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 0.8);
    key.position.set(5000, 9000, 6000);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.35);
    fill.position.set(-6000, 3000, -4000);
    scene.add(fill);
    const holder = new THREE.Group();
    scene.add(holder);
    const resize = () => {
      const w = mount.clientWidth || 600;
      renderer.setSize(w, heightRef.current);
      camera.aspect = w / heightRef.current;
      camera.updateProjectionMatrix();
    };
    handlesRef.current = { holder, camera, controls, resize };
    let raf = 0;
    const tick = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener('resize', resize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(mount);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      renderer.domElement.removeEventListener('pointerdown', engage);
      mount.removeEventListener('pointerleave', release);
      ro?.disconnect();
      disposeChildren(holder);
      controls.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      handlesRef.current = null;
    };
  }, []);

  useEffect(() => { handlesRef.current?.resize(); }, [height]);

  // Rebuild the group whenever the model or a toggle changes.
  useEffect(() => {
    const group = buildTeepeeGroup(model, { showTent, showStove, showPerson, showCot });
    setObjects(sceneObjectNames(group));
    const bounds = group.userData.bounds as Bounds;
    boundsRef.current = bounds;
    const h = handlesRef.current;
    if (!h) {
      disposeChildren(group);
      return;
    }
    disposeChildren(h.holder);
    h.holder.add(group);
    const last = framedRef.current;
    if (!last || changedOver25(last.radius, bounds.radius) || changedOver25(last.height, bounds.height)) {
      frame(bounds);
    }
  }, [model, showTent, showStove, showPerson, showCot, frame]);

  const toggles: Array<[string, boolean, (v: boolean) => void]> = [
    ['tent', showTent, setShowTent],
    ['stove', showStove, setShowStove],
    ['person', showPerson, setShowPerson],
    ['cot', showCot, setShowCot],
  ];
  const standing = model.fit.standingRadius;

  return (
    <div data-testid="teepee-scene" data-objects={objects.join(',')} className="space-y-2">
      <div
        ref={mountRef}
        role="img"
        aria-label="3D teepee scene"
        className="w-full overflow-hidden rounded bg-muted/30"
        style={{ height }}
      >
        {noWebGL && <p className="p-4 text-xs text-muted-foreground">The 3D scene needs WebGL.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {toggles.map(([name, value, set]) => (
          <label key={name} className="flex items-center gap-1">
            <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} />
            {name}
          </label>
        ))}
        <button
          type="button"
          className="rounded border px-2 py-0.5"
          onClick={() => { if (boundsRef.current) frame(boundsRef.current); }}
        >
          reset view
        </button>
        <span className="text-muted-foreground">drag to orbit; click first, then wheel to zoom</span>
      </div>
      <ul data-testid="teepee-fit" className="space-y-0.5 text-xs text-muted-foreground">
        {model.fit.objects.map((o) => (
          <li key={o.id} data-object={o.id}>{fitLine(o, model)}</li>
        ))}
        <li data-object="standing">
          {standing > 0
            ? `Standing circle: ${formatLength(2 * standing, model.inputs.units, 'big')} across`
            : 'No standing room'}
        </li>
      </ul>
    </div>
  );
}
