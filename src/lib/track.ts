import type { Edge } from '@/data/types';

// Track length ÷ straight-line sum. Red, yellow, blue, violet, pink and airport come from published
// line lengths (Wikipedia, Dec 2026). The others are assumed.
const FACTOR: Record<string, number> = { red: 1.047, yellow: 1.034, blue: 1.033, violet: 1.075, pink: 1.127, airport: 1.046 };
const DEFAULT_FACTOR = 1.07;
// Running speed between stops, km/h.
const SPEED: Record<string, number> = { airport: 75, aqua: 40, rapid: 40 };
// Acceleration, braking and the stop itself, per segment.
const STOP_SECONDS = 35;

export const trackKm = (e: Edge) => (e.lineId === 'walk' ? e.distanceKm : e.distanceKm * (FACTOR[e.lineId] ?? DEFAULT_FACTOR));

export const rideMinutes = (e: Edge) =>
  e.lineId === 'walk' ? e.timeMinutes : (trackKm(e) / (SPEED[e.lineId] ?? 45)) * 60 + STOP_SECONDS / 60;
