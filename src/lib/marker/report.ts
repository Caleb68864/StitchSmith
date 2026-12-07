import type { MarkerPlan } from './plan.js';

function csv(value: string | number): string {
  const text = String(value);
  return /[,"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buyReportText(plan: MarkerPlan, title = 'Fabric to buy'): string {
  const lines = [title];
  for (const marker of plan.materials) lines.push(`${marker.materialId}: ${marker.widthMm} mm wide, ${marker.lengthM.toFixed(2)} m (${marker.lengthYd.toFixed(2)} yd), buy ${marker.buyYd.toFixed(3)} yd, utilisation ${(marker.utilisation * 100).toFixed(0)}%`);
  for (const strip of plan.strips) lines.push(`${strip.materialId} ${strip.widthMm} mm strip: ${strip.lengthM.toFixed(2)} m (${strip.lengthYd.toFixed(2)} yd), buy ${strip.buyYd.toFixed(3)} yd`);
  for (const warning of plan.warnings) lines.push(`WARNING: ${warning}`);
  lines.push('Utilisation is by bounding box; pieces are packed as rectangles.');
  return lines.join('\n');
}

export function buyReportCsv(plan: MarkerPlan): string {
  const rows = [['Material', 'Type', 'Width (mm)', 'Length (m)', 'Length (yd)', 'Buy (yd)', 'Utilisation (%)']];
  for (const marker of plan.materials) rows.push([marker.materialId, 'fabric', String(marker.widthMm), marker.lengthM.toFixed(3), marker.lengthYd.toFixed(3), marker.buyYd.toFixed(3), (marker.utilisation * 100).toFixed(1)]);
  for (const strip of plan.strips) rows.push([strip.materialId, 'strip', String(strip.widthMm), strip.lengthM.toFixed(3), strip.lengthYd.toFixed(3), strip.buyYd.toFixed(3), '']);
  return rows.map((row) => row.map(csv).join(',')).join('\r\n');
}
