import { TIER1 } from './transfers';

export const PENALTY = { light: 6, moderate: 15, strong: 40 };
export const DEFAULT_PREFS = {
  crowded: ['rajiv-chowk', 'kashmere-gate'],
  strength: 'moderate' as keyof typeof PENALTY,
  longWalks: Object.keys(TIER1),
  avoidLongWalks: false,
  avoidCrowded: false,
  reducedMotion: false,
  haptics: true,
  wakeLock: false,
  halo: 'standard' as 'standard' | 'thick' | 'extra',
  labelSize: 'default' as 'small' | 'default' | 'large',
  dimming: 'balanced' as 'subtle' | 'balanced' | 'focus',
  home: '',
  work: '',
};
export type Prefs = typeof DEFAULT_PREFS;

const OLD_WALKS = 'dhaula-kuan,durgabai-deshmukh-south-campus,netaji-subhash-place,noida-sector-51,noida-sector-52';

/** Saved settings over the defaults. An untouched old long-walk list moves to the new one. */
export function withDefaults(saved: Partial<Prefs>): Prefs {
  const prefs = { ...DEFAULT_PREFS, ...saved };
  return [...prefs.longWalks].sort().join() === OLD_WALKS ? { ...prefs, longWalks: DEFAULT_PREFS.longWalks } : prefs;
}
