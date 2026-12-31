// Walking effort when changing trains. Minutes are estimates, not surveyed timings.
type Transfer = { minutes: number; note: string };

/** Long or multi-level changes: the default "long walk" list in Settings. */
export const TIER1: Record<string, Transfer> = {
  'dhaula-kuan': { minutes: 2, note: 'about 1 km by footbridge and travelator' },
  'durgabai-deshmukh-south-campus': { minutes: 2, note: 'about 1 km by footbridge and travelator' },
  'kalkaji-mandir': { minutes: 5, note: 'long multi-level change' },
  'noida-sector-52': { minutes: 2, note: 'walk outside the station' },
  'noida-sector-51': { minutes: 2, note: 'walk outside the station' },
  'hauz-khas': { minutes: 5, note: 'deep transfer' },
  'lajpat-nagar': { minutes: 4, note: 'long change' },
  'janakpuri-west': { minutes: 4, note: 'long change' },
  'netaji-subhash-place': { minutes: 5, note: 'long walkway between platforms' },
  azadpur: { minutes: 5, note: 'long multi-level change' },
};
/** Manageable, with caveats. */
export const TIER2: Record<string, Transfer> = {
  'new-delhi': { minutes: 3, note: 'Airport Express is a separate concourse' },
  'rajouri-garden': { minutes: 3, note: 'moderate walk' },
  'mayur-vihar-i': { minutes: 3, note: 'moderate walk' },
  welcome: { minutes: 3, note: 'moderate walk' },
  karkarduma: { minutes: 3, note: 'moderate walk' },
  sikanderpur: { minutes: 3, note: 'walk to the Rapid Metro' },
  dwarka: { minutes: 3, note: 'moderate walk' },
  'kashmere-gate': { minutes: 3, note: 'large, busy station' },
};
export const WALK_PENALTY = { heavy: 15, moderate: 6 };
export const CROWDED = new Set(['rajiv-chowk', 'kashmere-gate']);
export const WAIT_MINUTES = 3;

export function transferAt(id: string): Transfer & { long: boolean } {
  if (id === 'rajiv-chowk') return { minutes: 3, note: 'very crowded at peak hours', long: true };
  const heavy = TIER1[id];
  return heavy ? { ...heavy, long: true } : { ...(TIER2[id] ?? { minutes: 2, note: '' }), long: false };
}
