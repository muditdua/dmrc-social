import { edges } from '@/data/edges';
import { findRoute } from '@/lib/dijkstra';

export type RoutePrefs = NonNullable<Parameters<typeof findRoute>[3]>;
export type Saved = RoutePrefs & { legs?: [string, string][] };
type Ride = { origin: string; dest: string; last_station: string | null; route_prefs?: Saved | null };
const usable = edges.filter((e) => e.status === 'operational');

// The sharer's saved legs win, so every viewer follows exactly the same path.
export function plan(origin: string, dest: string, prefs?: Saved | null) {
  let at = origin;
  const saved = (prefs?.legs ?? []).flatMap(([to, line]) => {
    const edge = usable.find((e) => e.lineId === line && ((e.from === at && e.to === to) || (e.to === at && e.from === to)));
    const hop = edge ? [{ from: at, to, edge }] : [];
    at = to;
    return hop;
  });
  if (saved.length && saved.length === prefs?.legs?.length && at === dest) return saved;
  return findRoute(usable, origin, dest, prefs ?? undefined) ?? findRoute(usable, origin, dest) ?? [];
}
export const legs = (origin: string, dest: string, prefs?: RoutePrefs | null) => plan(origin, dest, prefs).map((h): [string, string] => [h.to, h.edge.lineId]);

// Anchored to the reported station (or the start), never to the clock.
export function progress(r: Ride) {
  const hops = plan(r.origin, r.dest, r.route_prefs);
  const path = hops.length ? [r.origin, ...hops.map((h) => h.to)] : [];
  const from = Math.max(r.last_station ? path.indexOf(r.last_station) : -1, 0);
  let t = 0, change: { station: string; mins: number } | null = null;
  for (let i = from; i < hops.length; i++) {
    if (i > 0 && !change && hops[i].edge.lineId !== hops[i - 1].edge.lineId) change = { station: hops[i].from, mins: Math.round(t) };
    t += hops[i].edge.timeMinutes;
  }
  return { hops, path, at: path[from] ?? r.origin, change, eta: Math.round(t) };
}

// Gives the same answer whichever ride is passed first.
export function overlap(a: Ride, b: Ride) {
  if (a.origin === b.origin && a.dest === b.dest) return 'Same route';
  const mine = new Set(progress(a).path);
  return progress(b).path.some((id) => mine.has(id)) ? 'Might cross paths' : '';
}
