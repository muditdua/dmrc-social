import type { Station } from '@/data/types';

// Greedy label placement: more important stations claim space first, overlapping labels are dropped.
export function placeLabels(stations: Station[], zoom: number, angle: number, ends: Set<string>, textScale = 1): Set<string> {
  const scale = 256 * 2 ** zoom;
  const rad = (angle * Math.PI) / 180;
  const rank = (s: Station) => (s.isInterchange ? s.lineIds.length * 10 : 0) + (ends.has(s.id) ? 5 : 0) + (s.status === 'operational' ? 1 : 0);
  const boxes: { x: number; y: number; w: number }[] = [];
  const shown = new Set<string>();
  for (const s of [...stations].sort((a, b) => rank(b) - rank(a))) {
    const sin = Math.sin((s.lat * Math.PI) / 180);
    const px = ((s.lng + 180) / 360) * scale;
    const py = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
    const w = s.name.length * 6.6 * textScale + 14;
    // The label sits to the right of its station in map space; the text itself stays upright.
    const cx = px + w / 2 + 8;
    const x = cx * Math.cos(rad) - py * Math.sin(rad);
    const y = cx * Math.sin(rad) + py * Math.cos(rad);
    if (boxes.some((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 4 && Math.abs(b.y - y) < 22 * textScale)) continue;
    boxes.push({ x, y, w });
    shown.add(s.id);
  }
  return shown;
}
