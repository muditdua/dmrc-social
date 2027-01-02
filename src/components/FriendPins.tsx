'use client';
import L from 'leaflet';
import { useCallback, useEffect, useState } from 'react';
import { Marker, Popup } from 'react-leaflet';
import { db } from '@/lib/social';
import { load } from '@/lib/storage';
import { onSync } from '@/lib/sync';
import { overlap, progress } from '@/lib/progress';
import { stations } from '@/data/stations';

// Built as DOM nodes so names and URLs are never parsed as HTML.
function icon(url: string | null | undefined, name: string, stale: boolean, color?: string | null) {
  const el = document.createElement(url ? 'img' : 'div');
  if (el instanceof HTMLImageElement) { el.src = url!; el.alt = name; } else el.textContent = name.slice(0, 1).toUpperCase();
  el.style.cssText = `rotate:var(--counter, 0deg);width:36px;height:36px;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;background:#1f2937;color:#fff;font-weight:700;border:3px solid ${stale ? '#9ca3af' : '#22c55e'};opacity:${stale ? 0.7 : 1}`;
  if (!url && color) el.style.background = color;
  return L.divIcon({ html: el, className: '', iconSize: [36, 36], iconAnchor: [18, 46], popupAnchor: [0, -46] });
}
type Pin = { station: string; icon: L.DivIcon; id: string; who: string; lat: number; lng: number; text: string };
export default function FriendPins() {
  const [pins, setPins] = useState<Pin[]>([]);
  const refresh = useCallback(async () => {
    if (!db || !load('mc-pins', true)) return setPins([]);
    const me = (await db.auth.getSession()).data.session?.user.id;
    if (!me) return setPins([]);
    const [r, p] = await Promise.all([db.from('rides').select().gt('expires_at', new Date().toISOString()), db.from('profiles').select('id,handle,name,avatar_url,avatar_color')]);
    setPins((r.data ?? []).filter((x) => !(x.user_id === me && x.paused)).flatMap((ride) => {
      const now = progress(ride);
      const own = r.data?.find((x) => x.user_id === me);
      const match = own && ride.user_id !== me ? overlap(own, ride) : '';
      const change = now.change ? `, changes in ~${now.change.mins} min` : '';
      const seen = Math.round((Date.now() - Date.parse(ride.updated_at)) / 60000);
      const s = stations.find((x) => x.id === (ride.last_station ?? now.at));
      const user = p.data?.find((x) => x.id === ride.user_id);
      return s ? [{ station: s.id, id: ride.user_id, who: ride.user_id === me ? 'You' : `${user?.name || user?.handle || 'Friend'}${match && ` · ${match}`}`, icon: icon(user?.avatar_url, user?.name || user?.handle || '?', !!ride.last_station && seen > 10, user?.avatar_color), lat: s.lat, lng: s.lng, text: ride.last_station ? `Last seen near ${s.name} · ${seen}m ago, ~${now.eta} min left${change}` : `At ${s.name}, ~${now.eta} min left${change}` }] : [];
    }));
  }, []);
  useEffect(() => {
    if (!db) return;
    refresh();
    const ch = db.channel('mc-pins').on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, refresh).subscribe();
    const timer = setInterval(refresh, 30000);
    addEventListener('mc-pins', refresh);
    const off = onSync(refresh);
    return () => { off(); clearInterval(timer); removeEventListener('mc-pins', refresh); db!.removeChannel(ch); };
  }, [refresh]);
  return <>{pins.map((p) => {
    const group = pins.filter((q) => q.station === p.station), shift = (group.indexOf(p) - (group.length - 1) / 2) * 30;
    const o = p.icon.options, fanned = L.divIcon({ ...o, iconAnchor: [18 - shift, 46], popupAnchor: [shift, -46] });
    return <Marker key={p.id} position={[p.lat, p.lng]} icon={fanned}><Popup><b>{p.who}</b><br />{p.text}<br /><button type="button" onClick={() => dispatchEvent(new CustomEvent('mc-select', { detail: p.station }))}>Station options</button></Popup></Marker>;
  })}</>;
}
