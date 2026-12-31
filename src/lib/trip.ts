import { lines } from '@/data/lines';
import { isChange, transferMinutes, type Hop } from './dijkstra';
import { fareKm } from './fareDistance';
import { rideMinutes } from './track';

const UNPRICED = ['aqua'];

export function tripStats(route: Hop[], includePlanned = false) {
  const legs: Hop[][] = [];
  for (const h of route) {
    const leg = legs.at(-1);
    if (leg && !isChange(leg.at(-1)!, h)) leg.push(h); else legs.push([h]);
  }
  const rides = legs.filter((leg) => leg[0].edge.lineId !== 'walk');
  return {
    legs,
    // Fare distance: shortest DMRC path, not necessarily the one displayed.
    km: fareKm(route, includePlanned),
    minutes: Math.round(route.reduce((t, h, i) => t + rideMinutes(h.edge) + transferMinutes(route[i - 1], h), 0)),
    changes: rides.slice(1).map((leg) => leg[0].from),
    separate: UNPRICED.filter((id) => route.some((h) => h.edge.lineId === id)).map((id) => lines.find((l) => l.id === id)!.name),
  };
}

export const changeCount = (n: number) => `${n} change${n === 1 ? '' : 's'}`;

export function summaryText(from: string, to: string, stats: ReturnType<typeof tripStats>, fare: { token: number; card: number } | null, name: (id: string) => string) {
  const price = fare ? ` | ₹${fare.token} (₹${Number.isInteger(fare.card) ? fare.card : fare.card.toFixed(2)} Smart Card)` : '';
  const via = stats.changes.length ? ` (${stats.changes.map(name).join(', ')})` : '';
  const extra = stats.separate.length ? ` | + ${stats.separate.join(', ')} fare not included` : '';
  return `${name(from)} → ${name(to)} | ~${stats.minutes} min${price} | ${changeCount(stats.changes.length)}${via}${extra}`;
}
