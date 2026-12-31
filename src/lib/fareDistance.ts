import { edges } from '@/data/edges';
import type { Edge } from '@/data/types';
import { trackKm } from './track';
import type { Hop } from './dijkstra';

// Fare-only overrides (straight-line multiplier). These are calibrated to reported fares, NOT measured track:
// published section lengths for the March 2026 stretches suggest they are really 5–13% longer.
const PREFIX = (ids: string[]) => new Set(ids.slice(1).flatMap((b, i) => [`${ids[i]}|${b}`, `${b}|${ids[i]}`]));
const OVERRIDES: [Set<string>, number][] = [
  // Pink, Maujpur → Majlis Park
  [PREFIX(['maujpur-babarpur', 'yamuna-vihar', 'bhajanpura', 'khajuri-khas', 'nanaksar-sonia-vihar', 'soorghat', 'jagatpur-wazirabad', 'jharoda-majra', 'burari', 'majlis-park']), 1],
  // Magenta, Deepali Chowk → Majlis Park
  [PREFIX(['deepali-chowk', 'madhuban-chowk', 'uttari-pitampura-prashant-vihar', 'haiderpur-village', 'haiderpur-badli-mor', 'bhalaswa', 'majlis-park']), 1],
  // Pink, Netaji Subhash Place → Mayapuri (fairly straight)
  [PREFIX(['netaji-subhash-place', 'shakurpur', 'punjabi-bagh-west', 'esi-basaidarapur', 'rajouri-garden', 'mayapuri']), 1.05],
];
const SEPARATE = ['airport', 'aqua', 'rapid'];

export function fareEdgeKm(e: Edge): number {
  if (e.lineId === 'walk' || SEPARATE.includes(e.lineId)) return 0;
  const override = OVERRIDES.find(([set]) => set.has(`${e.from}|${e.to}`));
  return override ? e.distanceKm * override[1] : trackKm(e);
}

/**
 * DMRC charges for the shortest way between two stations, whichever way you ride.
 * Routes using a separately ticketed line are charged on the DMRC part actually ridden.
 */
export function fareKm(route: Hop[], includePlanned = false): number {
  const ridden = route.reduce((t, h) => t + fareEdgeKm(h.edge), 0);
  if (route.some((h) => SEPARATE.includes(h.edge.lineId))) return ridden;
  const from = route[0].from, to = route.at(-1)!.to;
  const near = new Map<string, [string, number][]>();
  for (const e of edges) {
    if (SEPARATE.includes(e.lineId) || (!includePlanned && e.status !== 'operational')) continue;
    for (const [a, b] of [[e.from, e.to], [e.to, e.from]]) near.set(a, [...(near.get(a) ?? []), [b, fareEdgeKm(e)]]);
  }
  const best = new Map([[from, 0]]);
  const done = new Set<string>();
  for (;;) {
    let at = '';
    for (const [id, km] of best) if (!done.has(id) && (!at || km < best.get(at)!)) at = id;
    if (!at) return ridden;
    if (at === to) return best.get(at)!;
    done.add(at);
    for (const [next, km] of near.get(at) ?? []) {
      const total = best.get(at)! + km;
      if (total < (best.get(next) ?? Infinity)) best.set(next, total);
    }
  }
}
