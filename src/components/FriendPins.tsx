'use client';
import { useCallback, useEffect, useState } from 'react';
import { CircleMarker, Popup } from 'react-leaflet';
import { db } from '@/lib/social';
import { load } from '@/lib/storage';
import { edges } from '@/data/edges';
import { stations } from '@/data/stations';
import { findRoute } from '@/lib/dijkstra';

type Pin = { id: string; who: string; lat: number; lng: number; text: string };
export default function FriendPins() {
  const [pins, setPins] = useState<Pin[]>([]);
  const refresh = useCallback(async () => {
    if (!db || !load('mc-pins', true)) return setPins([]);
    const me = (await db.auth.getSession()).data.session?.user.id;
    if (!me) return setPins([]);
    const [r, p] = await Promise.all([db.from('rides').select().neq('user_id', me).gt('expires_at', new Date().toISOString()), db.from('profiles').select('id,handle,name')]);
    setPins((r.data ?? []).flatMap((ride) => {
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
      return s ? [{ id: ride.user_id, who: user?.name || user?.handle || 'Friend', lat: s.lat, lng: s.lng, text: ride.last_station ? `Last seen near ${s.name} · ${seen}m ago` : `Estimated near ${s.name}, ~${Math.max(0, Math.round(t - elapsed))} min left${change}` }] : [];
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
  return <>{pins.map((p) => <CircleMarker key={p.id} center={[p.lat, p.lng]} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#3b82f6', fillOpacity: 1 }}><Popup><b>{p.who}</b><br />{p.text}</Popup></CircleMarker>)}</>;
}
