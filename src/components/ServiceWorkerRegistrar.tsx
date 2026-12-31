'use client';
import { useEffect } from 'react';

export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production') {
      // Remove a worker left behind by `npm start` on this address.
      navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => r.unregister())).catch(() => {});
      window.caches?.keys().then((keys) => keys.filter((k) => k.startsWith('mc-metro-')).forEach((k) => caches.delete(k))).catch(() => {});
      return;
    }
    const register = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        await navigator.serviceWorker.ready;
        // Files loaded before the worker took control would otherwise be missing on the first offline visit.
        const loaded = performance.getEntriesByType('resource').map((e) => e.name)
          .filter((u) => u.startsWith(`${location.origin}/_next/static/`));
        const cache = await caches.open('mc-metro-static-v6'); // same name as STATIC in sw.js
        await Promise.all([...new Set(loaded)].map((u) => cache.add(u).catch(() => {})));
      } catch {
        // Offline support is optional; the app works without it.
      }
    };
    const later = () => setTimeout(register, 1500); // let the lazy map chunk load first
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
    return () => window.removeEventListener('load', later);
  }, []);
  return null;
}
