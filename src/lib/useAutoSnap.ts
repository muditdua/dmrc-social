import { useEffect, useRef } from 'react';
import { stations } from '@/data/stations';

// Watches GPS only while enabled. Snaps to a station on the route within about 1 km.
export function useAutoSnap(on: boolean, path: string[], current: string | null, write: (id: string) => void, fail: (m: string) => void) {
  const live = useRef({ path, current, write, fail, at: 0 });
  Object.assign(live.current, { path, current, write, fail });
  useEffect(() => {
    if (!on || !navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(({ coords }) => {
      const s = live.current;
      if (coords.accuracy > 500 || Date.now() - s.at < 45000) return;
      let best = '', km = 1;
      for (const st of stations) {
        if (!s.path.includes(st.id)) continue;
        const d = 111 * Math.hypot(st.lat - coords.latitude, (st.lng - coords.longitude) * Math.cos((st.lat * Math.PI) / 180));
        if (d < km) { km = d; best = st.id; }
      }
      if (best && best !== s.current) { s.at = Date.now(); s.write(best); }
    }, (e) => s_fail(e.code), { enableHighAccuracy: false, maximumAge: 30000 });
    const s_fail = (code: number) => live.current.fail(code === 1 ? 'Location permission denied. Pick your station manually.' : 'GPS unavailable. Pick your station manually.');
    return () => navigator.geolocation.clearWatch(watch);
  }, [on]);
}
