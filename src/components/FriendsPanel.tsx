'use client';
import { useCallback, useEffect, useState } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';
import StationPicker from './StationPicker';
import { stations } from '@/data/stations';
import { edges } from '@/data/edges';
import { findRoute } from '@/lib/dijkstra';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key, { auth: { storageKey: 'mc-auth' } }) : null;
type Profile = { id: string; handle: string; name: string | null };
type Link = { a: string; b: string; status: string };
type Ride = { user_id: string; origin: string; dest: string; note: string | null; viewers: string[]; paused: boolean; started_at: string; updated_at: string; expires_at: string; last_station: string | null };
let lastTap = 0;
const tooSoon = () => Date.now() - lastTap < 5000 || !(lastTap = Date.now());
const open_ = edges.filter((e) => e.status === 'operational');
const live = stations.filter((s) => s.status === 'operational');
const station = (id: string) => stations.find((s) => s.id === id)?.name ?? id;
const HEAVY = ['Rajiv Chowk', 'Kashmere Gate', 'Mandi House', 'Azadpur', 'Hauz Khas'];
const path = (a: string, b: string) => (a && b && a !== b ? findRoute(open_, a, b) ?? [] : []);
const mins = (t: string) => Math.round((Date.now() - Date.parse(t)) / 60000);

function about(r: Ride, mine: ReturnType<typeof path>) {
  const hops = path(r.origin, r.dest);
  const used = new Set(mine.flatMap((h) => [h.from, h.to]));
  let t = 0, change = '';
  for (let i = 1; i < hops.length; i++) {
    t += hops[i - 1].edge.timeMinutes;
    const wait = Math.round(t - mins(r.started_at));
    if (!change && wait >= 0 && hops[i].edge.lineId !== hops[i - 1].edge.lineId) change = `Switching at ${station(hops[i].from)} in ~${wait} min${HEAVY.includes(station(hops[i].from)) ? ' (busy interchange)' : ''}`;
  }
  const total = hops.reduce((n, h) => n + h.edge.timeMinutes, 0);
  return { change, eta: Math.max(0, Math.round(total - mins(r.started_at))), cross: hops.some((h) => used.has(h.from) || used.has(h.to)) };
}

export default function FriendsPanel({ from = '', to = '', page = false }) {
  const [shown, setShown] = useState(page);
  const [session, setSession] = useState<Session | null>(null);
  const [people, setPeople] = useState<Profile[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [rides, setRides] = useState<Ride[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [origin, setOrigin] = useState('');
  const [dest, setDest] = useState('');
  const [viewers, setViewers] = useState<string[]>([]);
  const [length, setLength] = useState(60);
  const [msg, setMsg] = useState('');
  const me = session?.user.id;

  const refresh = useCallback(async () => {
    if (!db || !me) return;
    const [p, l, r, b] = await Promise.all([db.from('profiles').select(), db.from('friendships').select(), db.from('rides').select(), db.from('blocks').select('blocked')]);
    if (p.error || l.error || r.error || b.error) return setMsg('Could not refresh. Retrying.');
    setPeople(p.data); setLinks(l.data); setBlocked(b.data.map((x) => x.blocked));
    setRides((r.data as Ride[]).filter((x) => Date.parse(x.expires_at) > Date.now()));
  }, [me]);
  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((_, s) => setSession(s));
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!db || !me || !shown) return;
    refresh();
    // supabase-js rejoins dropped channels itself; polling covers missed events.
    const ch = db.channel('mc-rides').on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, refresh).subscribe();
    const timer = setInterval(refresh, 30000);
    window.addEventListener('online', refresh);
    return () => { clearInterval(timer); window.removeEventListener('online', refresh); db.removeChannel(ch); };
  }, [me, shown, refresh]);

  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await q; setMsg(error?.message ?? 'Saved'); refresh(); };
  const who = (id: string) => { const p = people.find((x) => x.id === id); return p?.name || p?.handle || 'Friend'; };
  const mine = rides.find((r) => r.user_id === me);
  const myRoute = from && to ? path(from, to) : mine ? path(mine.origin, mine.dest) : [];
  const friends = links.filter((l) => l.status === 'accepted').map((l) => (l.a === me ? l.b : l.a));
  const patch = (v: Partial<Ride>) => run(db!.from('rides').update(v).eq('user_id', me!));
  const note = (text: string) => tooSoon() ? setMsg('Wait a few seconds') : patch({ note: text, updated_at: new Date().toISOString() });
  const ask = (label: string) => window.prompt(label)?.trim();

  if (!shown) return <button className="panel absolute bottom-3 left-1/2 z-[1050] -translate-x-1/2 px-4 py-2 text-sm" onClick={() => setShown(true)}>Friends</button>;
  return (
    <aside className={`panel space-y-3 overflow-y-auto p-3 text-sm ${page ? 'mx-auto h-dvh max-w-md' : 'absolute inset-y-2 right-2 z-[1050] w-80 max-w-[calc(100%-1rem)]'}`}>
      {page ? <a href="/">Back to map</a> : <button className="field" onClick={() => setShown(false)}>Close</button>}
      <p role="status">{msg}</p>
      {!db ? <p>Friends isn’t configured yet. Add the Supabase variables from .env.example.</p>
      : !me ? <button className="field" onClick={() => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/friends` } })}>Sign in with Google</button>
      : !people.some((p) => p.id === me) ? <button className="field" onClick={() => { const h = ask('Choose a handle (a-z, 0-9, _)'); if (h) run(db.from('profiles').insert({ id: me, handle: h })); }}>Choose your handle</button>
      : <>
        {rides.filter((r) => r.user_id !== me).map((r) => { const a = about(r, myRoute); return (
          <div key={r.user_id} className="panel p-2">
            <b>{who(r.user_id)}</b>{a.cross && <span> · Might cross paths</span>}
            <p>{station(r.origin)} to {station(r.dest)}, ~{a.eta} min left (estimate)</p>
            {a.change && <p>{a.change}</p>}
            {r.last_station && <p>Last seen near {station(r.last_station)} · {mins(r.updated_at)}m ago{mins(r.updated_at) > 10 && ' (stale)'}</p>}
            <p>{r.note} · sharing ends in {Math.max(0, -mins(r.expires_at))}m</p>
          </div>); })}
        <b>{mine ? (mine.paused ? 'Your ride is hidden' : 'You are sharing') : 'Sharing is off'}</b>
        {mine && <>
          <div className="flex gap-2"><button className="field" onClick={() => patch({ paused: !mine.paused })}>{mine.paused ? 'Resume' : 'Ghost'}</button><button className="field" onClick={() => run(db.from('rides').delete().eq('user_id', me))}>Stop sharing</button></div>
          <div className="flex flex-wrap gap-1">{['Boarding now', 'Stuck at signal', 'Packed coach', 'Exam mode', 'Low battery', 'Headphones on', 'Gate 2', 'Pink Line side', 'Near lift'].map((t) => <button key={t} className="panel px-2 py-1" onClick={() => note(t)}>{t}</button>)}</div>
          <StationPicker single label="I’m near" stations={live} selected={mine.last_station ? [mine.last_station] : []} onPick={(id) => !tooSoon() && patch({ last_station: id, updated_at: new Date().toISOString() })} />
        </>}
        <StationPicker single label="From" stations={live} selected={origin ? [origin] : []} onPick={setOrigin} />
        <StationPicker single label="To" stations={live} selected={dest ? [dest] : []} onPick={setDest} />
        <button className="field" disabled={!from || !to} onClick={() => { setOrigin(from); setDest(to); }}>Use active route</button>
        {friends.map((id) => <label key={id} className="block"><input type="checkbox" checked={viewers.includes(id)} onChange={(e) => setViewers((v) => (e.target.checked ? [...v, id] : v.filter((x) => x !== id)))} /> {who(id)}</label>)}
        <select className="field" value={length} onChange={(e) => setLength(+e.target.value)}>{[30, 60, 120, 240].map((m) => <option key={m} value={m}>Share for {m} minutes</option>)}</select>
        <button className="field" disabled={!path(origin, dest).length || !viewers.length || viewers.length > 10} onClick={() => { const now = new Date(); run(db.from('rides').upsert({ user_id: me, origin, dest, viewers, paused: false, note: null, last_station: null, started_at: now.toISOString(), updated_at: now.toISOString(), expires_at: new Date(+now + length * 60000).toISOString() })); setViewers([]); }}>Start sharing</button>
        <b>Friends</b>
        {links.map((l) => { const o = l.a === me ? l.b : l.a, pair = { a: l.a, b: l.b }; return (
          <div key={o} className="flex items-center gap-1">
            <span className="flex-1 truncate">{who(o).slice(0, 1).toUpperCase()} · {who(o)}{l.status === 'pending' && (l.a === me ? ' (sent)' : ' (wants to add you)')}</span>
            {l.status === 'pending' && l.b === me && <button onClick={() => run(db.from('friendships').update({ status: 'accepted' }).match(pair))}>Accept</button>}
            <button onClick={() => run(db.from('friendships').delete().match(pair))}>Remove</button>
            <button onClick={async () => { await db.from('blocks').insert({ blocked: o }); run(db.from('friendships').delete().match(pair)); }}>Block</button>
          </div>); })}
        {blocked.map((id) => <button key={id} className="field" onClick={() => run(db.from('blocks').delete().eq('blocked', id))}>Unblock {who(id)}</button>)}
        <button className="field" onClick={() => { const h = ask('Friend’s handle'); const p = people.find((x) => x.handle === h); if (p) run(db.from('friendships').insert({ b: p.id })); else if (h) setMsg('No such handle'); }}>Add friend</button>
        <button className="field" onClick={() => { const n = ask('Display name'); if (n) run(db.from('profiles').update({ name: n.slice(0, 30) }).eq('id', me)); }}>Change display name</button>
        <button className="field" onClick={() => db.auth.signOut()}>Sign out</button>
      </>}
    </aside>
  );
}
