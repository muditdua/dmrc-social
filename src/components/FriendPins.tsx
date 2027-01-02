'use client';
import L from 'leaflet';
import { useCallback, useEffect, useState } from 'react';
import { Marker, Popup } from 'react-leaflet';
import { db } from '@/lib/social';
import { load } from '@/lib/storage';
import { edges } from '@/data/edges';
import { stations } from '@/data/stations';
import { findRoute } from '@/lib/dijkstra';

// Built as DOM nodes so names and URLs are never parsed as HTML.
function icon(url: string | null | undefined, name: string, stale: boolean) {
  const el = document.createElement(url ? 'img' : 'div');
  if (el instanceof HTMLImageElement) { el.src = url!; el.alt = name; } else el.textContent = name.slice(0, 1).toUpperCase();
  el.style.cssText = `width:36px;height:36px;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;background:#1f2937;color:#fff;font-weight:700;border:3px solid ${stale ? '#9ca3af' : '#22c55e'};opacity:${stale ? 0.7 : 1}`;
  return L.divIcon({ html: el, className: '', iconSize: [36, 36], iconAnchor: [18, 18] });
}
type Pin = { icon: L.DivIcon; id: string; who: string; lat: number; lng: number; text: string };
export default function FriendPins() {
  const [pins, setPins] = useState<Pin[]>([]);
  const refresh = useCallback(async () => {
    if (!db || !load('mc-pins', true)) return setPins([]);
    const me = (await db.auth.getSession()).data.session?.user.id;
    if (!me) return setPins([]);
    const [r, p] = await Promise.all([db.from('rides').select().gt('expires_at', new Date().toISOString()), db.from('profiles').select('id,handle,name,avatar_url')]);
    setPins((r.data ?? []).filter((x) => !(x.user_id === me && x.paused)).flatMap((ride) => {
      const hops = findRoute(edges.filter((e) => e.status === 'operational'), ride.origin, ride.dest) ?? [];
      const elapsed = (Date.now() - Date.parse(ride.started_at)) / 60000;
      let t = 0, at: string = ride.origin, change = '';
      for (let i = 0; i < hops.length; i++) {
        if (i && !change && t >= elapsed && hops[i].edge.lineId !== hops[i - 1].edge.lineId) change = `, changes in ~${Math.round(t - elapsed)} min`;
        t += hops[i].edge.timeMinutes;
        if (t <= elapsed) at = hops[i].to;
      }
      const seen = Math.round((Date.now() - Date.parse(ride.updated_at)) / 60000);
      const s = stations.find((x) => x.id === (ride.last_station ?? at));
      const user = p.data?.find((x) => x.id === ride.user_id);
      return s ? [{ id: ride.user_id, who: ride.user_id === me ? 'You' : user?.name || user?.handle || 'Friend', icon: icon(user?.avatar_url, user?.name || user?.handle || '?', !!ride.last_station && seen > 10), lat: s.lat, lng: s.lng, text: ride.last_station ? `Last seen near ${s.name} · ${seen}m ago` : `Estimated near ${s.name}, ~${Math.max(0, Math.round(t - elapsed))} min left${change}` }] : [];
    }));
  }, []);
  useEffect(() => {
    if (!db) return;
    refresh();
    const ch = db.channel('mc-pins').on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, refresh).subscribe();
    const timer = setInterval(refresh, 30000);
    addEventListener('mc-pins', refresh);
    return () => { clearInterval(timer); removeEventListener('mc-pins', refresh); db!.removeChannel(ch); };
  }, [refresh]);
  return <>{pins.map((p) => <Marker key={p.id} position={[p.lat, p.lng]} icon={p.icon}><Popup><b>{p.who}</b><br />{p.text}</Popup></Marker>)}</>;
}
