import { useEffect, useRef } from 'react';
import { nearestOperational } from '@/lib/nearest';
import { stations } from '@/data/stations';

// Watches GPS only while enabled. Snaps to a station on the route within about 1 km.
export function useAutoSnap(on: boolean, path: string[], current: string | null, write: (id: string) => void, fail: (m: string) => void) {
  const live = useRef({ path, current, write, fail, at: 0 });
  Object.assign(live.current, { path, current, write, fail });
  useEffect(() => {
    if (!on || !navigator.geolocation) return;
    live.current.at = 0; // switching on skips the cooldown once
    let pending: ReturnType<typeof setTimeout> | undefined, told = false;
    const watch = navigator.geolocation.watchPosition(({ coords }) => {
      const s = live.current;
      clearTimeout(pending);
      if (coords.accuracy > 2000) { if (!told) s.fail('GPS signal is too weak. Keeping your pick.'); told = true; return; }
      // Same matching as Nearest: stations on the route first, then any operational station.
      const route = stations.filter((st) => st.status === 'operational' && s.path.includes(st.id));
      let hit = route.length ? nearestOperational(route, coords.latitude, coords.longitude) : null;
      if (!hit || hit.km > 2) hit = nearestOperational(stations, coords.latitude, coords.longitude);
      if (hit.km > 5) { if (!told) s.fail('No station within 5 km. Keeping your pick.'); told = true; return; }
      const best = hit.station.id;
      s.fail(s.path.includes(best) ? '' : `Off-route snap: ${hit.station.name}`);
      // A fix inside the cooldown is held and written when the cooldown ends.
      pending = setTimeout(() => { const now = live.current; if (best !== now.current) { now.at = Date.now(); now.write(best); } }, Math.max(0, s.at + 45000 - Date.now()));
    }, (e) => s_fail(e.code), { enableHighAccuracy: false, maximumAge: 0, timeout: 20000 });
    const s_fail = (code: number) => live.current.fail(code === 1 ? 'Location permission denied. Pick your station manually.' : 'GPS unavailable. Pick your station manually.');
    return () => { clearTimeout(pending); navigator.geolocation.clearWatch(watch); };
  }, [on]);
}
