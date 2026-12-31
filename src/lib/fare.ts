// DMRC distance slabs, August 2025 revision. Distances are estimates, so verify against DMRC.
const LIMITS = [2, 5, 12, 21, 32];
const WEEKDAY = [11, 21, 32, 43, 54, 64];
const SUNDAY = [11, 11, 21, 32, 43, 54];

export type Ticket = 'token' | 'card' | 'offPeak';

/** Sundays and the three national holidays use the lower slabs. */
export function isHoliday(date: Date): boolean {
  return date.getDay() === 0 || ['0-26', '7-15', '9-2'].includes(`${date.getMonth()}-${date.getDate()}`);
}

export function estimateFare(km: number, holiday = false): number {
  const slab = LIMITS.findIndex((max) => km <= max);
  return (holiday ? SUNDAY : WEEKDAY)[slab < 0 ? LIMITS.length : slab];
}

/** Smart Card: 10% off the token fare. Off-peak: a further 10% off the Smart Card fare. */
export function fareBreakdown(km: number, date = new Date()): Record<Ticket, number> {
  const token = estimateFare(km, isHoliday(date));
  const round = (n: number) => Math.round(n * 100) / 100;
  return { token, card: round(token * 0.9), offPeak: round(token * 0.9 * 0.9) };
}

export const rupees = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;
