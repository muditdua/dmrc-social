import type { Edge } from '@/data/types';
import { CROWDED, TIER2, WAIT_MINUTES, WALK_PENALTY, transferAt } from './transfers';
import { rideMinutes } from './track';

export interface Hop { from: string; to: string; edge: Edge }

// A change of line, or of Blue Line branch: Vaishali ↔ Noida means switching trains at Yamuna Bank.
export function isChange(a: Hop, b: Hop): boolean {
  if (a.edge.lineId !== b.edge.lineId) return true;
  const ends = [a.from, b.to];
  if (a.to === 'ashok-park-main' && ends.includes('inderlok') && ends.includes('satguru-ram-singh-marg')) return true;
  if (a.to === 'maujpur-babarpur' && ends.includes('gokulpuri')) return true; // Shiv Vihar branch
  return a.to === 'yamuna-bank' && a.edge.branch !== b.edge.branch && [a.from, b.to].includes('akshardham');
}

/** Extra minutes for getting from one hop onto the next. A walk edge already carries its own time. */
export function transferMinutes(prev: Hop | undefined, hop: Hop): number {
  if (!prev || hop.edge.lineId === 'walk' || !isChange(prev, hop)) return 0;
  return (prev.edge.lineId === 'walk' ? 0 : transferAt(hop.from).minutes) + WAIT_MINUTES;
}

export interface RouteOptions {
  fewest?: boolean;
  avoidCrowds?: boolean;
  crowdedIds?: string[];
  crowdedPenalty?: number;
  longWalkIds?: string[];
  avoidLongWalks?: boolean;
  /** No changing trains or walking transfers here; riding through is still allowed. */
  excludedIds?: string[];
}

// State is (station, line) so that changing line can be penalised.
export function findRoute(edges: Edge[], start: string, end: string, {
  fewest = false, avoidCrowds = false, crowdedIds = [...CROWDED], crowdedPenalty = 15, longWalkIds = [], avoidLongWalks = false, excludedIds = [],
}: RouteOptions = {}): Hop[] | null {
  const adj = new Map<string, Hop[]>();
  for (const edge of edges)
    for (const [from, to] of edge.oneWay ? [[edge.from, edge.to]] : [[edge.from, edge.to], [edge.to, edge.from]]) {
      const list = adj.get(from) ?? [];
      list.push({ from, to, edge });
      adj.set(from, list);
    }
  type State = { at: string; cost: number; path: Hop[] };
  const queue: State[] = [{ at: start, cost: 0, path: [] }];
  const seen = new Set<string>();
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const s = queue.shift()!;
    if (s.at === end) return s.path;
    const prev = s.path.at(-1);
    const key = `${s.at}|${prev?.from}|${prev?.edge.lineId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const hop of adj.get(s.at) ?? []) {
      if (prev && hop.to === prev.from) continue; // no doubling back to dodge a change
      const transfer = transferMinutes(prev, hop);
      let extra = transfer + (fewest && transfer ? 1000 : 0);
      // Changing at a busy hub costs a lot, riding through it a little.
      const walking = hop.edge.lineId === 'walk';
      if (excludedIds.length && ((transfer && excludedIds.includes(hop.from)) || (walking && [hop.from, hop.to].some((id) => excludedIds.includes(id))))) continue;
      if (avoidCrowds && prev && crowdedIds.includes(hop.from)) extra += transfer ? crowdedPenalty : Math.round(crowdedPenalty / 5);
      if (avoidLongWalks) {
        const listed = (id: string) => longWalkIds.includes(id);
        if ((transfer && listed(hop.from)) || (walking && [hop.from, hop.to].some(listed))) extra += WALK_PENALTY.heavy;
        else if (transfer && hop.from in TIER2) extra += WALK_PENALTY.moderate;
      }
      queue.push({ at: hop.to, cost: s.cost + rideMinutes(hop.edge) + extra, path: [...s.path, hop] });
    }
  }
  return null;
}
