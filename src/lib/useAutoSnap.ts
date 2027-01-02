import { useEffect, useRef } from 'react';
import { stations } from '@/data/stations';

// Watches GPS only while enabled. Snaps to a station on the route within about 1 km.
export function useAutoSnap(on: boolean, path: string[], current: string | null, write: (id: string) => void, fail: (m: string) => void) {
  const live = useRef({ path, current, write, fail, at: 0 });
  Object.assign(live.current, { path, current, write, fail });
  useEffect(() => {
    if (!on || !navigator.geolocation) return;
    let pending: ReturnType<typeof setTimeout> | undefined, told = false;
    const watch = navigator.geolocation.watchPosition(({ coords }) => {
      const s = live.current;
      clearTimeout(pending);
      let best = '', km = 1;
      for (const st of coords.accuracy > 500 ? [] : stations) {
        if (!s.path.includes(st.id)) continue;
        const d = 111 * Math.hypot(st.lat - coords.latitude, (st.lng - coords.longitude) * Math.cos((st.lat * Math.PI) / 180));
        if (d < km) { km = d; best = st.id; }
      }
      if (!best) { if (!told) s.fail('No reliable station on your route within 1 km. Keeping your pick.'); told = true; return; }
      // A fix inside the cooldown is held and written when the cooldown ends.
      pending = setTimeout(() => { const now = live.current; if (best !== now.current) { now.at = Date.now(); now.write(best); } }, Math.max(0, s.at + 45000 - Date.now()));
    }, (e) => s_fail(e.code), { enableHighAccuracy: false, maximumAge: 0, timeout: 20000 });
    const s_fail = (code: number) => live.current.fail(code === 1 ? 'Location permission denied. Pick your station manually.' : 'GPS unavailable. Pick your station manually.');
    return () => { clearTimeout(pending); navigator.geolocation.clearWatch(watch); };
  }, [on]);
}
