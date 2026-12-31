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

export default function FriendsPanel({ from = '', to = '' }) {
  const [shown, setShown] = useState(false);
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
  const [tab, setTab] = useState<'Live' | 'Friends'>('Live');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).has('friends')) setShown(true);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setShown(false); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []);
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
    if (!db || !me) return;
    refresh();
    // supabase-js rejoins dropped channels itself; polling covers missed events.
    const ch = db.channel('mc-rides').on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, refresh).subscribe((s) => setOnline(s === 'SUBSCRIBED'));
    const timer = setInterval(refresh, 30000);
    window.addEventListener('online', refresh);
    return () => { clearInterval(timer); window.removeEventListener('online', refresh); db.removeChannel(ch); };
  }, [me, refresh]);

  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    const { error } = await q;
    setBusy(false); setMsg(error?.message ?? ''); await refresh();
    return !error;
  };
  const who = (id: string) => { const p = people.find((x) => x.id === id); return p?.name || p?.handle || 'Friend'; };
  const profile = people.find((p) => p.id === me);
  const mine = rides.find((r) => r.user_id === me);
  const others = rides.filter((r) => r.user_id !== me);
  const myRoute = from && to ? path(from, to) : mine ? path(mine.origin, mine.dest) : [];
  const friends = links.filter((l) => l.status === 'accepted').map((l) => (l.a === me ? l.b : l.a));
  const patch = (v: Partial<Ride>) => run(db!.from('rides').update(v).eq('user_id', me!));
  const stamp = () => new Date().toISOString();
  const chip = (on: boolean) => `rounded-full border border-current/25 px-3 py-1 ${on ? 'bg-blue-600 text-white' : ''}`;
  const card = 'space-y-2 rounded-xl border border-current/15 p-2';

  // One inline input serves the handle, display name, friend search and ride note.
  const entry = (placeholder: string, action: string, submit: (v: string) => Promise<boolean> | void, pattern?: string) => (
    <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await submit(text.trim())) setText(''); }}>
      <input className="field min-w-0 flex-1" required maxLength={30} pattern={pattern} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
      <button className={chip(false)} disabled={busy}>{action}</button>
    </form>
  );

  if (!shown) return <button className="panel absolute bottom-3 left-1/2 z-[1050] -translate-x-1/2 !rounded-full px-4 py-2 text-sm backdrop-blur" onClick={() => setShown(true)}>Friends{others.length > 0 && ` · ${others.length}`}</button>;
  return (
    <aside aria-label="Friends and live share" className="panel friends-card fixed inset-x-2 bottom-2 z-[1050] flex max-h-[70dvh] flex-col gap-2 !rounded-2xl p-3 pt-4 text-sm backdrop-blur md:absolute md:inset-x-auto md:bottom-auto md:right-3 md:top-16 md:max-h-[calc(100dvh-5rem)] md:w-80">
      <header data-drag className="flex items-center gap-2">
        <b className="flex-1">Friends &amp; Live Share</b>
        <span title={online ? 'Live' : 'Reconnecting'} className={`size-2 rounded-full ${online ? 'bg-green-500' : 'bg-amber-500'}`} />
        <button className="px-2 text-lg" aria-label="Close" onClick={() => setShown(false)}>×</button>
      </header>
      {msg && <p role="alert" className="text-red-400">{msg}</p>}
      <div className="min-h-0 space-y-2 overflow-y-auto">
      {!db ? <p>Friends isn’t configured yet. Add the Supabase variables from .env.example.</p>
      : !me ? <button className="field" onClick={() => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/friends` } })}>Sign in with Google</button>
      : !profile ? entry('Choose a handle (a-z, 0-9, _)', 'Save', (h) => run(db.from('profiles').insert({ id: me, handle: h })), '[a-z0-9_]{3,20}')
      : <>
        <div className="flex gap-1">{(['Live', 'Friends'] as const).map((t) => <button key={t} aria-pressed={tab === t} className={`flex-1 ${chip(tab === t)}`} onClick={() => { setTab(t); setText(''); setMsg(''); }}>{t}</button>)}</div>
        {tab === 'Live' ? <>
          <div className={card}>
            {mine ? <>
              <b>{mine.paused ? 'Your ride is hidden' : 'You are sharing'}</b>
              <div className="flex gap-1"><button disabled={busy} className={chip(mine.paused)} onClick={() => patch({ paused: !mine.paused })}>{mine.paused ? 'Resume' : 'Ghost'}</button><button disabled={busy} className={chip(false)} onClick={() => run(db.from('rides').delete().eq('user_id', me))}>Stop</button></div>
              <div className="flex flex-wrap gap-1">{['Boarding now', 'Stuck at signal', 'Packed coach', 'Exam mode', 'Low battery', 'Headphones on', 'Gate 2', 'Pink Line side'].map((t) => <button key={t} className={chip(mine.note === t)} onClick={() => tooSoon() ? setMsg('Wait a few seconds') : patch({ note: t, updated_at: stamp() })}>{t}</button>)}</div>
              {entry('Note or fare split', 'Post', (v) => tooSoon() ? setMsg('Wait a few seconds') : patch({ note: v, updated_at: stamp() }))}
              <StationPicker single label="I’m near" stations={live} selected={mine.last_station ? [mine.last_station] : []} onPick={(id) => { if (!tooSoon()) patch({ last_station: id, updated_at: stamp() }); }} />
            </> : <>
              <b>Share my ride (off)</b>
              <StationPicker single label="From" stations={live} selected={origin ? [origin] : []} onPick={setOrigin} />
              <StationPicker single label="To" stations={live} selected={dest ? [dest] : []} onPick={setDest} />
              <button className="underline" disabled={!from || !to} onClick={() => { setOrigin(from); setDest(to); }}>Use active route</button>
              <div className="flex gap-1">{[30, 60, 120, 240].map((m) => <button key={m} className={chip(length === m)} onClick={() => setLength(m)}>{m < 60 ? '30m' : `${m / 60}h`}</button>)}</div>
              <div className="flex flex-wrap gap-1">{friends.map((id) => <button key={id} aria-pressed={viewers.includes(id)} className={chip(viewers.includes(id))} onClick={() => setViewers((v) => v.includes(id) ? v.filter((x) => x !== id) : [...v, id].slice(0, 10))}>{who(id)}</button>)}{friends.length > 1 && <button className="underline" onClick={() => setViewers(friends.slice(0, 10))}>Select circle</button>}</div>
              <button className={chip(true)} disabled={busy || !path(origin, dest).length || !viewers.length} onClick={async () => { const now = new Date(); if (await run(db.from('rides').upsert({ user_id: me, origin, dest, viewers, paused: false, note: null, last_station: null, started_at: now.toISOString(), updated_at: now.toISOString(), expires_at: new Date(+now + length * 60000).toISOString() }))) setViewers([]); }}>Start sharing</button>
            </>}
          </div>
          {!others.length && <p className="opacity-60">No friends are sharing a ride right now.</p>}
          {others.map((r) => { const a = about(r, myRoute); return (
            <div key={r.user_id} className={card}>
              <b>{who(r.user_id)}</b>{a.cross && <span className="text-blue-400"> Might cross paths</span>}
              <p>{station(r.origin)} to {station(r.dest)}, ~{a.eta} min left (estimate)</p>
              {a.change && <p>{a.change}</p>}
              {r.last_station && <p>Last seen near {station(r.last_station)} · {mins(r.updated_at)}m ago{mins(r.updated_at) > 10 && ' (stale)'}</p>}
              <p className="opacity-60">{r.note} · ends in {Math.max(0, -mins(r.expires_at))}m</p>
            </div>); })}
        </> : <>
          {entry('Friend’s handle', 'Add', async (h) => { const p = people.find((x) => x.handle === h); if (!p) { setMsg('No such handle'); return false; } return run(db.from('friendships').insert({ b: p.id })); })}
          {!links.length && <p className="opacity-60">Add a friend by their handle.</p>}
          {links.map((l) => { const o = l.a === me ? l.b : l.a, pair = { a: l.a, b: l.b }, remove = () => run(db.from('friendships').delete().match(pair)); return (
            <div key={o} className="flex items-center gap-2">
              <span className="flex-1 truncate">{who(o)}{l.status === 'pending' && (l.a === me ? ' (sent)' : ' (request)')}</span>
              {l.status === 'pending' && l.b === me && <><button className={chip(true)} onClick={() => run(db.from('friendships').update({ status: 'accepted' }).match(pair))}>Accept</button><button className={chip(false)} onClick={remove}>Decline</button></>}
              <details className="relative"><summary className="cursor-pointer list-none px-2">⋯</summary><div className="flex gap-1"><button className={chip(false)} onClick={remove}>Remove</button><button className={chip(false)} onClick={async () => { if (await run(db.from('blocks').insert({ blocked: o }))) remove(); }}>Block</button></div></details>
            </div>); })}
          {blocked.length > 0 && <details><summary className="cursor-pointer">Blocked ({blocked.length})</summary>{blocked.map((id) => <div key={id} className="flex justify-between py-1"><span>{who(id)}</span><button className="underline" onClick={() => run(db.from('blocks').delete().eq('blocked', id))}>Unblock</button></div>)}</details>}
          {entry('New display name', 'Rename', (n) => run(db.from('profiles').update({ name: n }).eq('id', me)))}
        </>}
        <footer className="flex justify-between border-t border-current/15 pt-2"><span className="truncate">{who(me)} @{profile.handle}</span><button className="underline" onClick={() => db.auth.signOut()}>Sign out</button></footer>
      </>}
      </div>
    </aside>
  );
}
