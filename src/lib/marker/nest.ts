import type { NestItem, NestPlacement, NestResult } from './types.js';

type Rect = { x: number; y: number; w: number; h: number };
type Candidate = { rectIndex: number; rotationIndex: number; rotationDeg: number; w: number; h: number; rect: Rect };
const EPS = 1e-6;

export function footprint(wMm: number, hMm: number, rotationDeg: number): { wMm: number; hMm: number } {
  const radians = rotationDeg * Math.PI / 180;
  return {
    wMm: Math.round((Math.abs(wMm * Math.cos(radians)) + Math.abs(hMm * Math.sin(radians))) * 1000) / 1000,
    hMm: Math.round((Math.abs(wMm * Math.sin(radians)) + Math.abs(hMm * Math.cos(radians))) * 1000) / 1000,
  };
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;
}

function contains(a: Rect, b: Rect): boolean {
  return a.x <= b.x + EPS && a.y <= b.y + EPS && a.x + a.w >= b.x + b.w - EPS && a.y + a.h >= b.y + b.h - EPS;
}

function split(free: Rect[], used: Rect): Rect[] {
  const next: Rect[] = [];
  for (const r of free) {
    if (!overlaps(r, used)) { next.push(r); continue; }
    if (used.x > r.x + EPS) next.push({ x: r.x, y: r.y, w: used.x - r.x, h: r.h });
    if (used.x + used.w < r.x + r.w - EPS) next.push({ x: used.x + used.w, y: r.y, w: r.x + r.w - used.x - used.w, h: r.h });
    if (used.y > r.y + EPS) next.push({ x: r.x, y: r.y, w: r.w, h: used.y - r.y });
    if (used.y + used.h < r.y + r.h - EPS) next.push({ x: r.x, y: used.y + used.h, w: r.w, h: r.y + r.h - used.y - used.h });
  }
  return next.filter((r, i) => r.w > EPS && r.h > EPS && !next.some((other, j) => i !== j && contains(other, r)));
}

function invalidItem(item: NestItem): boolean {
  return !Number.isFinite(item.wMm) || item.wMm <= 0 || !Number.isFinite(item.hMm) || item.hMm <= 0 ||
    !Array.isArray(item.rotationsDeg) || item.rotationsDeg.length === 0 || item.rotationsDeg.some((r) => !Number.isFinite(r));
}

function betterCandidate(c: Candidate, best: Candidate): boolean {
  const bottom = c.rect.y + c.h; const bestBottom = best.rect.y + best.h;
  if (Math.abs(bottom - bestBottom) > EPS) return bottom < bestBottom;
  if (Math.abs(c.rect.y - best.rect.y) > EPS) return c.rect.y < best.rect.y;
  if (Math.abs(c.rect.x - best.rect.x) > EPS) return c.rect.x < best.rect.x;
  if (c.rotationIndex !== best.rotationIndex) return c.rotationIndex < best.rotationIndex;
  return c.rectIndex < best.rectIndex;
}

export function nest(items: NestItem[], widthMm: number, gapMm = 0): NestResult {
  const placements: NestPlacement[] = [];
  const unplaced: NestResult['unplaced'] = [];
  const badWidth = !Number.isFinite(widthMm) || widthMm <= 0;
  const ordered = [...items].sort((a, b) => (b.wMm * b.hMm) - (a.wMm * a.hMm) || Math.max(b.wMm, b.hMm) - Math.max(a.wMm, a.hMm) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  if (badWidth) return { widthMm, gapMm, placements, unplaced: items.map(({ key }) => ({ key, reason: `invalid width: ${key}` })), lengthMm: 0, utilisation: 0 };
  let free: Rect[] = [{ x: 0, y: 0, w: widthMm + gapMm, h: 1e9 }];
  for (const item of ordered) {
    if (invalidItem(item)) { unplaced.push({ key: item.key, reason: 'invalid item' }); continue; }
    let best: Candidate | undefined;
    for (let ri = 0; ri < free.length; ri++) for (let oi = 0; oi < item.rotationsDeg.length; oi++) {
      const f = footprint(item.wMm, item.hMm, item.rotationsDeg[oi]);
      const w = f.wMm + gapMm; const h = f.hMm + gapMm; const r = free[ri];
      if (w > r.w + EPS || h > r.h + EPS) continue;
      const c: Candidate = { rectIndex: ri, rotationIndex: oi, rotationDeg: item.rotationsDeg[oi], w, h, rect: r };
      if (!best || betterCandidate(c, best)) best = c;
    }
    if (!best) {
      const narrowest = Math.min(...item.rotationsDeg.map((r) => footprint(item.wMm, item.hMm, r).wMm));
      unplaced.push({ key: item.key, reason: `${item.key}: ${narrowest > widthMm + EPS ? 'wider than the fabric' : 'no room'}` });
      continue;
    }
    const f = footprint(item.wMm, item.hMm, best.rotationDeg);
    placements.push({ key: item.key, xMm: best.rect.x, yMm: best.rect.y, wMm: f.wMm, hMm: f.hMm, rotationDeg: best.rotationDeg });
    free = split(free, { x: best.rect.x, y: best.rect.y, w: best.w, h: best.h });
  }
  const lengthMm = placements.reduce((max, p) => Math.max(max, p.yMm + p.hMm), 0);
  const utilisation = lengthMm === 0 ? 0 : placements.reduce((sum, p) => sum + p.wMm * p.hMm, 0) / (widthMm * lengthMm);
  return { widthMm, gapMm, placements, unplaced, lengthMm, utilisation };
}

export function checkNest(result: NestResult, items: NestItem[]): string[] {
  const problems: string[] = [];
  const byKey = new Map(items.map((item) => [item.key, item]));
  const seen = new Set<string>();
  for (const p of result.placements) {
    const item = byKey.get(p.key);
    if (!item) { problems.push(`unknown key: ${p.key}`); continue; }
    if (seen.has(p.key)) problems.push(`placed twice: ${p.key}`);
    seen.add(p.key);
    if (!Number.isFinite(p.xMm) || !Number.isFinite(p.yMm) || !Number.isFinite(p.wMm) || !Number.isFinite(p.hMm) ||
      p.xMm < -EPS || p.xMm + p.wMm > result.widthMm + EPS || p.yMm < -EPS) problems.push(`outside the fabric width: ${p.key}`);
    if (!item.rotationsDeg.includes(p.rotationDeg)) problems.push(`rotation not allowed: ${p.key}`);
    const f = footprint(item.wMm, item.hMm, p.rotationDeg);
    if (Math.abs(p.wMm - f.wMm) > EPS || Math.abs(p.hMm - f.hMm) > EPS) problems.push(`wrong footprint: ${p.key}`);
  }
  for (let i = 0; i < result.placements.length; i++) for (let j = i + 1; j < result.placements.length; j++) {
    const a = result.placements[i]; const b = result.placements[j];
    if (overlaps({ x: a.xMm, y: a.yMm, w: a.wMm + result.gapMm, h: a.hMm + result.gapMm }, { x: b.xMm, y: b.yMm, w: b.wMm + result.gapMm, h: b.hMm + result.gapMm })) problems.push(`overlap: ${a.key} and ${b.key}`);
  }
  for (const item of items) if (!seen.has(item.key) && !result.unplaced.some((u) => u.key === item.key)) problems.push(`missing: ${item.key}`);
  return problems;
}
