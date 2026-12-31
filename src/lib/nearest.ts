import type { Station } from '@/data/types';

/** Great-circle (Haversine) distance in kilometres. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

export function nearestOperational(stations: Station[], lat: number, lng: number) {
  return stations
    .filter((s) => s.status === 'operational')
    .map((station) => ({ station, km: haversineKm(lat, lng, station.lat, station.lng) }))
    .reduce((best, next) => (next.km < best.km ? next : best));
}
