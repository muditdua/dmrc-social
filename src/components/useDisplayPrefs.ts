import { useEffect } from 'react';
import type { Prefs } from '@/lib/prefs';

export const DIM = { subtle: 0.32, balanced: 0.14, focus: 0.06 };
export const HALO = { standard: 13, thick: 16, extra: 19 };
export const TEXT_SCALE = { small: 0.85, default: 1, large: 1.2 };

export const prefersLessMotion = () =>
  document.documentElement.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Page-wide effects of the Display & Access settings. */
export function useDisplayPrefs(prefs: Prefs, routeOpen: boolean) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('reduce-motion', prefs.reducedMotion);
    root.dataset.labels = prefs.labelSize;
    root.style.setProperty('--dim', String(DIM[prefs.dimming]));
  }, [prefs.reducedMotion, prefs.labelSize, prefs.dimming]);

  useEffect(() => {
    if (!prefs.haptics) return;
    const buzz = (e: Event) => { if ((e.target as Element).closest?.('button')) navigator.vibrate?.(10); };
    document.addEventListener('click', buzz, true);
    return () => document.removeEventListener('click', buzz, true);
  }, [prefs.haptics]);

  const awake = prefs.wakeLock && routeOpen;
  useEffect(() => {
    if (!awake || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (done) await next.release(); else lock = next;
      } catch {
        // Refused (battery saver, for example): the screen just behaves as usual.
      }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => { done = true; document.removeEventListener('visibilitychange', request); lock?.release().catch(() => {}); };
  }, [awake]);
}
