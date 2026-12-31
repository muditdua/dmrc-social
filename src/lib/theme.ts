import { useEffect, useState } from 'react';
import { load, save } from './storage';

export const THEMES = [
  { id: 'frosted-glass', name: 'Frosted Glass', summary: 'Blurred panels with a line-colour wash.', swatch: ['#121214', '#60a5fa', '#34d399'] },
  { id: 'neo-metro', name: 'Neo Metro', summary: 'Crisp transit board, high contrast.', swatch: ['#111318', '#818cf8', '#6ee7b7'] },
  { id: 'minimal-native', name: 'Minimal Native', summary: 'Soft cards and quiet hairlines.', swatch: ['#16171b', '#d4d4d8', '#34d399'] },
  { id: 'baseline', name: 'Baseline', summary: 'Flat dark charcoal, no effects.', swatch: ['#1a1a1c', '#2563eb', '#e5e7eb'] },
] as const;
export type Theme = (typeof THEMES)[number]['id'];
export const DEFAULT_THEME: Theme = 'frosted-glass';

/** Stored under localStorage "metro-theme"; applied as data-theme on <html>. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  useEffect(() => {
    const saved = load<Theme>('mc-metro-theme', DEFAULT_THEME);
    const next = THEMES.some((t) => t.id === saved) ? saved : DEFAULT_THEME;
    setTheme(next);
    document.documentElement.dataset.theme = next;
  }, []);
  const change = (next: Theme) => { setTheme(next); save('mc-metro-theme', next); document.documentElement.dataset.theme = next; };
  return [theme, change] as const;
}
