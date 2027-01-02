import { edges } from '@/data/edges';
import { findRoute } from '@/lib/dijkstra';

export type RoutePrefs = NonNullable<Parameters<typeof findRoute>[3]>;
type Ride = { route_prefs?: RoutePrefs | null; origin: string; dest: string; last_station: string | null; started_at: string; updated_at: string };

// Counts from the reported station when it is on the route, otherwise from the start of the ride.
export function progress(r: Ride) {
  const usable = edges.filter((e) => e.status === 'operational');
  const hops = findRoute(usable, r.origin, r.dest, r.route_prefs ?? undefined) ?? findRoute(usable, r.origin, r.dest) ?? [];
  const path = hops.length ? [r.origin, ...hops.map((h) => h.to)] : [];
  const seen = r.last_station ? path.indexOf(r.last_station) : -1;
  const from = Math.max(seen, 0);
  const since = (Date.now() - Date.parse(seen >= 0 ? r.updated_at : r.started_at)) / 60000;
  let t = 0, at = path[from] ?? r.origin, change: { station: string; mins: number } | null = null;
  for (let i = from; i < hops.length; i++) {
    if (i > from && !change && hops[i].edge.lineId !== hops[i - 1].edge.lineId && t >= since) change = { station: hops[i].from, mins: Math.round(t - since) };
    t += hops[i].edge.timeMinutes;
    if (seen < 0 && t <= since) at = hops[i].to;
  }
  return { hops, path, at, change, eta: Math.max(0, Math.round(t - since)) };
}

// Same set of stations means the same corridor; any shared station means the paths may cross.
export function overlap(mine: string[], theirs: string[]) {
  const shared = theirs.filter((id) => mine.includes(id)).length;
  if (!shared) return '';
  return shared === theirs.length && new Set(mine).size === new Set(theirs).size ? 'Same route' : 'Might cross paths';
}
