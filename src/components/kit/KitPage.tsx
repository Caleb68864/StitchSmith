import { useMemo, useState } from 'react';
import { addMember, makeEmptyKit, parseKit, removeMember, serializeKit, setMemberQuantity } from '../../lib/kit/file.js';
import { resolveKit } from '../../lib/kit/resolve.js';
import { buildShoppingList, shoppingListCsv } from '../../lib/kit/shopping.js';
import { computeKitWeight } from '../../lib/kit/weight.js';
import { planKit } from '../../lib/kit/yardage.js';
import { markerToSvg } from '../../lib/marker/svg.js';
import { buyReportCsv } from '../../lib/marker/report.js';
import { WIDTH_PRESETS } from '../../lib/marker/yardage.js';
import { downloadTextFile } from '../../utils/download.js';
import { generatorTitle } from '../../export/projectEnvelopeIO.js';

function slug(value: string): string { return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kit'; }

export function KitPage() {
  const [kit, setKit] = useState(() => makeEmptyKit('My kit'));
  const [error, setError] = useState<string | null>(null);
  const [widthChoice, setWidthChoice] = useState('58');
  const [customWidth, setCustomWidth] = useState('');
  const resolved = useMemo(() => resolveKit(kit), [kit]);
  const shopping = useMemo(() => resolved.ok ? buildShoppingList(resolved.members) : null, [resolved]);
  const widthMm = widthChoice === 'custom' ? Number(customWidth) * 25.4 : WIDTH_PRESETS.find(p => p.id === widthChoice)?.widthMm;
  const planResult = useMemo(() => resolved.ok && widthMm && widthMm > 0 ? planKit({ ...kit, fabricWidthMm: widthMm }) : null, [kit, resolved, widthMm]);
  const weight = useMemo(() => shopping ? computeKitWeight(shopping, kit.densities) : null, [shopping, kit.densities]);

  async function addFiles(files: FileList | null) {
    if (!files) return;
    let nextKit = kit;
    let firstError: string | null = null;
    for (const file of Array.from(files)) {
      const result = await new Promise<{ ok: true; text: string } | { ok: false; message: string }>(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve({ ok: true, text: String(reader.result ?? '') });
        reader.onerror = () => resolve({ ok: false, message: reader.error?.message ?? 'could not read file' });
        reader.readAsText(file);
      });
      if (!result.ok) { firstError ??= `${file.name}: ${result.message}`; continue; }
      const added = addMember(nextKit, result.text);
      if (added.ok) { nextKit = added.kit; setKit(nextKit); }
      else firstError ??= `${file.name}: ${added.error}`;
    }
    if (firstError) setError(firstError);
  }

  function updateDensity(kind: 'fabricGsm' | 'stripGPerM', key: string, raw: string) {
    const value = Number(raw);
    const next = { ...kit.densities[kind] };
    if (raw.trim() && Number.isFinite(value) && value > 0) next[key] = value;
    else delete next[key];
    setKit(current => ({ ...current, updatedAt: new Date().toISOString(), densities: { ...current.densities, [kind]: next } }));
  }

  const name = slug(kit.name);
  return <main className="mx-auto max-w-6xl space-y-6 p-6">
    <h1 className="text-2xl font-semibold">Kit builder</h1>
    <label className="block">Kit name <input aria-label="Kit name" value={kit.name} onChange={e => setKit(k => ({ ...k, name: e.target.value, updatedAt: new Date().toISOString() }))} className="ml-2 rounded border px-2 py-1" /></label>
    <div className="flex flex-wrap gap-3">
      <label>Add project files <input type="file" multiple accept=".json,application/json" data-testid="kit-add-input" aria-label="Add project files" onChange={e => { void addFiles(e.target.files); e.currentTarget.value = ''; }} /></label>
      <label>Open kit file <input type="file" accept=".json,application/json" data-testid="kit-open-input" aria-label="Open kit file" onChange={e => {
        const file = e.target.files?.[0]; if (!file) return;
        const reader = new FileReader(); reader.onload = () => { const result = parseKit(String(reader.result ?? '')); if (result.ok) { setKit(result.kit); setError(null); setWidthChoice(result.kit.fabricWidthMm ? 'custom' : '58'); setCustomWidth(result.kit.fabricWidthMm ? String(result.kit.fabricWidthMm / 25.4) : ''); } else setError(result.error); };
        reader.onerror = () => setError(reader.error?.message ?? 'could not read file'); reader.readAsText(file); e.currentTarget.value = '';
      }} /></label>
      <button onClick={() => downloadTextFile(`${name}.kit.json`, serializeKit(kit), 'application/json')}>Save kit</button>
    </div>
    {error && <div role="alert">{error}</div>}
    {kit.members.length === 0 ? <p>Add saved project files (Save Project from a generator page) to plan fabric, webbing and hardware for a whole kit.</p> : <ul className="space-y-2">{kit.members.map(member => <li key={member.id} data-testid={`kit-member-${member.id}`} className="flex items-center gap-3">
      <span>{member.label} — {generatorTitle(member.project.generatorId)}</span>
      <input type="number" min={1} max={99} aria-label={`Quantity for ${member.label}`} value={member.quantity} onChange={e => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 1 && n <= 99) setKit(k => setMemberQuantity(k, member.id, n)); }} />
      <button aria-label={`Remove ${member.label}`} onClick={() => setKit(k => removeMember(k, member.id))}>Remove</button>
    </li>)}</ul>}
    {!resolved.ok ? <div role="alert">{resolved.errors.map(e => <p key={e}>{e}</p>)}</div> : kit.members.length > 0 && <>
      <label>Fabric width <select aria-label="Fabric width" value={widthChoice} onChange={e => { setWidthChoice(e.target.value); if (e.target.value !== 'custom') { const width = WIDTH_PRESETS.find(p => p.id === e.target.value)?.widthMm; setKit(k => ({ ...k, fabricWidthMm: width, updatedAt: new Date().toISOString() })); } }}>
        <option value="54">54 in</option><option value="58">58 in</option><option value="60">60 in</option><option value="custom">Custom</option>
      </select></label>
      {widthChoice === 'custom' && <label>Custom width (inches) <input type="number" aria-label="Custom width (inches)" value={customWidth} onChange={e => { setCustomWidth(e.target.value); const n = Number(e.target.value) * 25.4; setKit(k => ({ ...k, ...(n > 0 ? { fabricWidthMm: n } : {}), updatedAt: new Date().toISOString() })); }} /></label>}
      {widthChoice === 'custom' && (!customWidth || !Number.isFinite(Number(customWidth)) || !(Number(customWidth) > 0)) ? <p>Enter a width</p> : planResult && planResult.ok && shopping && weight && <>
        <h2 className="text-xl font-semibold">Shopping list</h2>
        <h3>Fabric</h3><table><thead><tr><th>Material</th><th>Pieces</th><th>Area (m2)</th></tr></thead><tbody>{shopping.fabric.map(r => <tr key={r.materialId}><td>{r.materialId}</td><td>{r.pieceCount}</td><td>{r.areaM2.toFixed(3)}</td></tr>)}</tbody></table>
        <h3>Strips</h3><table><thead><tr><th>Material</th><th>Width mm</th><th>Metres</th><th>Yards</th><th>Cuts</th></tr></thead><tbody>{shopping.strips.map((r, i) => <tr key={`${r.materialId}-${r.widthMm}-${i}`}><td>{r.materialId}</td><td>{r.widthMm}</td><td>{r.lengthM.toFixed(2)}</td><td>{r.lengthYd.toFixed(2)}</td><td>{r.cutCount}</td></tr>)}</tbody></table>
        <h3>Hardware</h3><table data-testid="kit-hardware-table"><thead><tr><th>Item</th><th>Name</th><th>Quantity</th></tr></thead><tbody>{shopping.hardware.map(r => <tr key={r.id}><td>{r.id}</td><td>{r.name}</td><td>{r.quantity}</td></tr>)}</tbody></table>
        <button onClick={() => downloadTextFile(`${name}-shopping.csv`, shoppingListCsv(shopping), 'text/csv')}>Download shopping list CSV</button>
        <h2 className="text-xl font-semibold">Fabric to buy</h2>
        <div>{planResult.plan.materials.map(marker => <label key={marker.materialId} className="mr-4"><input type="checkbox" aria-label={`Nap: ${marker.materialId}`} checked={kit.napMaterialIds?.includes(marker.materialId) ?? false} onChange={e => setKit(k => ({ ...k, updatedAt: new Date().toISOString(), napMaterialIds: e.target.checked ? [...new Set([...(k.napMaterialIds ?? []), marker.materialId])] : (k.napMaterialIds ?? []).filter(id => id !== marker.materialId) }))} /> Nap: {marker.materialId}</label>)}</div>
        <table data-testid="kit-fabric-table"><thead><tr><th>Material</th><th>Width mm</th><th>Length m</th><th>Yards</th><th>Buy yd</th><th>Utilisation</th></tr></thead><tbody>{planResult.plan.materials.map(r => <tr key={r.materialId}><td>{r.materialId}</td><td>{r.widthMm}</td><td>{r.lengthM.toFixed(2)}</td><td>{r.lengthYd.toFixed(2)}</td><td>{r.buyYd.toFixed(3)}</td><td>{(r.utilisation * 100).toFixed(1)}%</td></tr>)}{planResult.plan.strips.map((r, i) => <tr key={`${r.materialId}-${i}`}><td>{r.materialId}</td><td>{r.widthMm}</td><td>{r.lengthM.toFixed(2)}</td><td>{r.lengthYd.toFixed(2)}</td><td>{r.buyYd.toFixed(3)}</td><td>—</td></tr>)}</tbody></table>
        <ul>{planResult.plan.warnings.map(w => <li key={w}>{w}</li>)}</ul>
        {planResult.plan.materials.map(marker => <section key={marker.materialId}><div data-testid={`kit-marker-${marker.materialId}`} dangerouslySetInnerHTML={{ __html: markerToSvg(marker) }} /><button onClick={() => downloadTextFile(`${name}-${marker.materialId}-marker.svg`, markerToSvg(marker), 'image/svg+xml')}>Download marker SVG for {marker.materialId}</button></section>)}
        <button onClick={() => downloadTextFile(`${name}-buy-report.csv`, buyReportCsv(planResult.plan), 'text/csv')}>Download buy report (CSV)</button>
        <p>Nesting is a heuristic; utilisation is by bounding box.</p>
        <h2 className="text-xl font-semibold">Weight</h2>
        {weight.lines.map(line => <label key={`${line.kind}-${line.densityKey}`} className="block">Density for {line.densityKey} <input type="number" aria-label={`Density for ${line.densityKey}`} value={kit.densities[line.kind === 'fabric' ? 'fabricGsm' : 'stripGPerM'][line.densityKey] ?? ''} onChange={e => updateDensity(line.kind === 'fabric' ? 'fabricGsm' : 'stripGPerM', line.densityKey, e.target.value)} /> {line.kind === 'fabric' ? 'g/m2' : 'g/m'}</label>)}
        <p>Total: <span data-testid="kit-weight-total">{weight.lines.some(line => line.weightG !== null) ? `${weight.totalG.toFixed(1)} g` : '-'}</span></p>
        <p>Status: <span data-testid="kit-weight-status">{weight.complete ? 'Complete' : `Incomplete: missing ${weight.missing.join(', ')}`}</span></p>
        <p>{weight.note}</p><p>Hardware not included: {weight.hardwareExcluded.count} items</p>
      </>}
    </>}
  </main>;
}
