import { airportFare } from './airportFare';
import type { Hop } from './dijkstra';
import { fareBreakdown, type Ticket } from './fare';

export const RAPID_FARE = 20;

export type TripFare = Record<Ticket, number> & { parts: { label: string; token: number }[] };

/** First and last station of every unbroken ride on one line. */
function runs(route: Hop[], line: string): [string, string][] {
  const found: [string, string][] = [];
  route.forEach((h, i) => {
    if (h.edge.lineId !== line) return;
    if (route[i - 1]?.edge.lineId === line) found.at(-1)![1] = h.to;
    else found.push([h.from, h.to]);
  });
  return found;
}

/** DMRC distance fare + Airport Express pair fare + Rapid Metro flat fare. Aqua Line is not priced. */
export function tripFare(route: Hop[], dmrcKm: number, date = new Date()): TripFare | null {
  const dmrc = dmrcKm > 0 ? fareBreakdown(dmrcKm, date) : null;
  const airport = runs(route, 'airport').reduce((t, [a, b]) => t + (airportFare(a, b) ?? 0), 0);
  const rapid = runs(route, 'rapid').length * RAPID_FARE;
  if (!dmrc && !airport && !rapid) return null;
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    token: (dmrc?.token ?? 0) + airport + rapid,
    // Airport Express gets the Smart Card 10% but no off-peak extra. Rapid Metro stays flat.
    card: round((dmrc?.card ?? 0) + airport * 0.9 + rapid),
    offPeak: round((dmrc?.offPeak ?? 0) + airport * 0.9 + rapid),
    parts: [
      { label: 'DMRC', token: dmrc?.token ?? 0 },
      { label: 'Airport Express', token: airport },
      { label: 'Rapid Metro', token: rapid },
    ].filter((p) => p.token > 0),
  };
}
