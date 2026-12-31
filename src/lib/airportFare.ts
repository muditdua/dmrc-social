// Airport Express station-to-station fares (₹), as supplied for this project.
const STATIONS = ['new-delhi', 'shivaji-stadium', 'dhaula-kuan', 'delhi-aerocity', 'igi-airport-t3', 'dwarka-sector-21', 'yashobhoomi-dwarka-sector-25'];
const FARES = [
  [11, 21, 43, 54, 64, 64, 75],
  [21, 11, 21, 32, 54, 64, 75],
  [43, 21, 11, 21, 32, 54, 64],
  [54, 32, 21, 11, 21, 32, 43],
  [64, 54, 32, 21, 11, 21, 32],
  [64, 64, 54, 32, 21, 11, 21],
  [75, 75, 64, 43, 32, 21, 11],
];

export function airportFare(from: string, to: string): number | undefined {
  return FARES[STATIONS.indexOf(from)]?.[STATIONS.indexOf(to)];
}
