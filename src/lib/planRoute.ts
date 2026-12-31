import { lines } from '@/data/lines';
import { edges } from '@/data/edges';
import { stations } from '@/data/stations';
import type { Station } from '@/data/types';
import { findRoute } from './dijkstra';
import { DEFAULT_PREFS, PENALTY } from './prefs';
import { changeCount, tripStats } from './trip';
import { tripFare } from './tripFare';

export const DISCLAIMER = 'Unofficial estimate. Fares, distances and times may be inaccurate; verify on the official DMRC app or site.';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const distance = (a: string, b: string) => {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
};

/** Exact name or id first, then a unique substring; otherwise say which stations could be meant. */
export function resolveStation(query: string, includePlanned = false): Station {
  const pool = stations.filter((s) => includePlanned || s.status === 'operational');
  const q = norm(query);
  if (!q) throw new Error('Station name is empty.');
  const exact = pool.find((s) => norm(s.name) === q || norm(s.id) === q);
  if (exact) return exact;
  const part = pool.filter((s) => norm(s.name).includes(q));
  if (part.length === 1) return part[0];
  if (part.length > 1) throw new Error(`"${query}" is ambiguous. Did you mean: ${part.slice(0, 8).map((s) => s.name).join('; ')}?`);
  if (!includePlanned && stations.some((s) => norm(s.name) === q)) throw new Error(`"${query}" is not open yet. Set includePlanned to true.`);
  const near = pool.map((s) => [distance(q, norm(s.name)), s.name] as const).sort((a, b) => a[0] - b[0]).slice(0, 5);
  throw new Error(`No station matches "${query}". Closest: ${near.map((n) => n[1]).join('; ')}.`);
}

export interface PlanInput {
  from: string; to: string; fewestChanges?: boolean; includePlanned?: boolean;
  avoidCrowded?: boolean; avoidWalks?: boolean; excludedStations?: string[];
}

// Servers usually run on UTC; holiday and Sunday fares follow the date in India.
function todayInIndia(): Date {
  const t = new Date(Date.now() + 5.5 * 3600_000);
  return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 12);
}

export function planRoute(input: PlanInput, origin: string) {
  const { fewestChanges = false, includePlanned = false, avoidCrowded = false, avoidWalks = false } = input;
  const from = resolveStation(input.from, includePlanned);
  const to = resolveStation(input.to, includePlanned);
  if (from.id === to.id) throw new Error('Start and destination are the same station.');
  const excludedIds = (input.excludedStations ?? []).map((s) => resolveStation(s, includePlanned).id);
  const usable = includePlanned ? edges : edges.filter((e) => e.status === 'operational');
  const route = findRoute(usable, from.id, to.id, {
    fewest: fewestChanges, avoidCrowds: avoidCrowded, crowdedPenalty: PENALTY.moderate,
    avoidLongWalks: avoidWalks, longWalkIds: DEFAULT_PREFS.longWalks, excludedIds,
  });
  if (!route) throw new Error('No route is possible with these options.');
  const stats = tripStats(route, includePlanned);
  const name = (id: string) => stations.find((s) => s.id === id)!.name;
  const params = new URLSearchParams({ from: from.id, to: to.id, mode: fewestChanges ? 'minInterchanges' : 'fastest', planned: includePlanned ? '1' : '0' });
  if (avoidCrowded) params.set('avoid', '1');
  if (avoidWalks) params.set('walks', '1');
  return {
    from: from.name,
    to: to.name,
    totalMinutes: stats.minutes,
    changes: changeCount(stats.changes.length),
    changeAt: stats.changes.map(name),
    legs: stats.legs.map((leg) => ({
      line: leg[0].edge.lineId === 'walk' ? 'Walk' : lines.find((l) => l.id === leg[0].edge.lineId)!.name,
      board: name(leg[0].from),
      alight: name(leg.at(-1)!.to),
      stops: leg.length,
    })),
    fares: tripFare(route, stats.km, todayInIndia()),
    faresNotIncluded: stats.separate,
    disclaimer: DISCLAIMER,
    url: `${origin}/?${params}`,
    note: excludedIds.length ? 'Excluded stations are not carried in the link.' : undefined,
  };
}
