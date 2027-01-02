'use client';
import { useExclusive } from '@/lib/overlay';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { db as client } from '@/lib/social';
import FriendRequests from './FriendRequests';
import { Users } from 'lucide-react';
import { useNav } from '@/lib/nav';
import Face from './Face';
import NearPicker from './NearPicker';
import PinsToggle from './PinsToggle';
import { createPortal } from 'react-dom';
import { onSync, ping } from '@/lib/sync';
import { legs, overlap, progress, type RoutePrefs, type Saved } from '@/lib/progress';
import { useAutoSnap } from '@/lib/useAutoSnap';
import { load, save } from '@/lib/storage';
import StationPicker from './StationPicker';
import { stations } from '@/data/stations';
import { edges } from '@/data/edges';
import { findRoute } from '@/lib/dijkstra';

const db = client;
type Profile = { id: string; handle: string; name: string | null; avatar_url: string | null; avatar_color?: string | null };
type Link = { a: string; b: string; status: string };
type Ride = { user_id: string; origin: string; dest: string; note: string | null; viewers: string[]; paused: boolean; started_at: string; updated_at: string; expires_at: string; last_station: string | null; route_prefs?: Saved | null };
let lastTap = 0;
const tooSoon = () => Date.now() - lastTap < 5000 || !(lastTap = Date.now());
const open_ = edges.filter((e) => e.status === 'operational');
const live = stations.filter((s) => s.status === 'operational');
const station = (id: string) => stations.find((s) => s.id === id)?.name ?? id;
const HEAVY = ['Rajiv Chowk', 'Kashmere Gate', 'Mandi House', 'Azadpur', 'Hauz Khas'];
const path = (a: string, b: string) => (a && b && a !== b ? findRoute(open_, a, b) ?? [] : []);
const mins = (t: string) => Math.round((Date.now() - Date.parse(t)) / 60000);

function about(r: Ride, mine?: Ride) {
  const p = progress(r);
  const change = p.change ? `Switching at ${station(p.change.station)} in ~${p.change.mins} min${HEAVY.includes(station(p.change.station)) ? ' (busy interchange)' : ''}` : '';
  return { change, eta: p.eta, cross: mine ? overlap(mine, r) : '' };
}

function Entry({ id, placeholder, action, submit, pattern, max = 30 }: { id: string; placeholder: string; action: string; submit: (v: string) => PromiseLike<boolean | void> | void; pattern?: string; max?: number }) {
  const [value, setValue] = useState('');
  return (
    <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await submit(value.trim())) setValue(''); }}>
      <input id={id} name={id} autoComplete="off" aria-label={placeholder} className="field min-w-0 flex-1" required maxLength={max} pattern={pattern} placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} />
      <button className="rounded-full border mc-edge px-3">{action}</button>
    </form>
  );
}

export default function FriendsPanel({ from = '', to = '', prefs }: { from?: string; to?: string; prefs?: RoutePrefs }) {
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
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).has('friends')) setShown(true);
    if (sessionStorage.getItem('mc-invite')) setTab('Friends');
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setShown(false); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []);
  const [circles, setCircles] = useState<{ id: string; name: string; members: string[] }[]>([]);
  const [circle, setCircle] = useState('');
  const [snap, setSnap] = useState(true);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => setSnap(load('mc-auto-snap', true)), []);
  const snapTo = (on: boolean) => { setSnap(on); save('mc-auto-snap', on); };
  useEffect(() => {
    if (!confirm) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setConfirm(false); } };
    addEventListener('keydown', esc, true);
    return () => removeEventListener('keydown', esc, true);
  }, [confirm]);
  const [gps, setGps] = useState('');
  const noCircles = useRef(false);
  const [pending, setPending] = useState(false);
  const nav = useNav();
  const me = session?.user.id;

  const refresh = useCallback(async () => {
    if (!db || !me) return;
    const [p, l, r, b] = await Promise.all([db.from('profiles').select(), db.from('friendships').select(), db.from('rides').select(), db.from('blocks').select('blocked')]);
    if (!noCircles.current) db.from('circles').select().order('name').then((c) => { noCircles.current = ['42501', 'PGRST205'].includes(c.error?.code ?? ''); setPending(noCircles.current); setCircles(c.data ?? []); });
    if (p.error || l.error || r.error || b.error) return setMsg('Could not refresh. Retrying.');
    setPeople(p.data); setLinks(l.data); setBlocked(b.data.map((x) => x.blocked));
    setRides((r.data as Ride[]).filter((x) => Date.parse(x.expires_at) > Date.now()));
  }, [me]);
  useEffect(() => { if (shown) setLength(load('mc-share-defaults', { mins: 60 }).mins); }, [shown]);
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
    addEventListener('online', refresh);
    const off = onSync(refresh);
    return () => { off(); clearInterval(timer); window.removeEventListener('online', refresh); db.removeChannel(ch); };
  }, [me, refresh]);

  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    const { error } = await q;
    setBusy(false); setMsg(error?.message ?? ''); if (!error) ping(); await refresh(); dispatchEvent(new Event('mc-pins'));
    return !error;
  };
  const face = (id: string) => people.find((x) => x.id === id)?.avatar_url;
  const tint = (id: string) => people.find((x) => x.id === id)?.avatar_color;
  const who = (id: string) => { const p = people.find((x) => x.id === id); return p?.name || p?.handle || 'Friend'; };
  const profile = people.find((p) => p.id === me);
  const mine = rides.find((r) => r.user_id === me);
  const others = rides.filter((r) => r.user_id !== me);
  const friends = links.filter((l) => l.status === 'accepted').map((l) => (l.a === me ? l.b : l.a));
  const patch = (v: Partial<Ride>) => {
    setRides((all) => all.map((r) => (r.user_id === me ? { ...r, ...v } : r)));
    return run(db!.from('rides').update(v).eq('user_id', me!));
  };
  const stamp = () => new Date().toISOString();
  const chip = (on: boolean) => `rounded-full border mc-edge px-3 py-1 ${on ? 'mc-accent text-white' : ''}`;
  const card = 'space-y-2 rounded-xl border mc-edge p-2';

  useAutoSnap(!!mine && !mine.paused && snap, mine ? progress(mine).path : [], mine?.last_station ?? null, (id) => patch({ last_station: id, updated_at: stamp() }), setGps);
  // Push planner changes (such as an avoided station) to the shared ride.
  const wanted = JSON.stringify(prefs ?? null), last = useRef(wanted);
  useEffect(() => {
    if (wanted === last.current) return;
    const t = setTimeout(() => {
      last.current = wanted;
      const next = JSON.parse(wanted) as RoutePrefs | null;
      if (mine) patch({ route_prefs: { ...next, legs: legs(mine.origin, mine.dest, next) } });
    }, 1000);
    return () => clearTimeout(t);
  }, [wanted]); // eslint-disable-line react-hooks/exhaustive-deps

  useExclusive('friends', shown, () => setShown(false));
  // Clicks on the map or chrome close the card; pop-ups rendered outside <main> do not.
  useEffect(() => {
    if (!shown) return;
    const away = (e: PointerEvent) => { const t = e.target as Element; if (t.closest('main') && !t.closest('.friends-card')) setShown(false); };
    addEventListener('pointerdown', away, true);
    return () => removeEventListener('pointerdown', away, true);
  }, [shown]);

  return (<>
    {nav && createPortal(<button type="button" className="mc-navbtn order-1" aria-expanded={shown} onClick={() => setShown(!shown)}><Users size={16} /> Friends{others.length > 0 && ` · ${others.length}`}</button>, nav)}
    {shown && createPortal(<div className="mc-dim" onClick={() => setShown(false)}>
    <aside role="dialog" aria-modal="true" aria-label="Friends and live share" className="mc-shell friends-card text-sm" onClick={(e) => e.stopPropagation()}>
      <header className="mc-head"><div><h2 className="flex items-center gap-2 text-xl font-semibold">Friends &amp; Live Share <span title={online ? 'Live' : 'Reconnecting'} className={`size-2 rounded-full ${online ? 'bg-green-500' : 'bg-amber-500'}`} /></h2><p className="mc-muted">Share your ride and manage friends</p></div><button type="button" className="h-9 w-9 text-xl" aria-label="Close" onClick={() => setShown(false)}>×</button></header>
      {msg && <p role="alert" className="text-red-400">{msg}</p>}
      <div className="mc-body space-y-3">
      {!db ? <p>Friends isn’t configured yet. Add the Supabase variables from .env.example.</p>
      : !me ? <button className="field" onClick={() => dispatchEvent(new Event('mc-open-account'))}>Sign in</button>
      : !profile ? <Entry id="mc-handle" placeholder="Choose a handle (a-z, 0-9, _)" action="Save" pattern="[a-z0-9_]{3,20}" submit={(h) => run(db.from('profiles').insert({ id: me, handle: h }))} />
      : <>
        <div className="mc-tabs mc-line">{(['Live', 'Friends'] as const).map((t) => <button type="button" key={t} aria-pressed={tab === t} onClick={() => { setTab(t); setMsg(''); }}>{t}</button>)}</div>
        {tab === 'Live' ? <>
          <div className="mc-cols">
<div className="mc-card space-y-2">
            {mine ? <>
              <div className="flex items-center justify-between gap-3"><b className="min-w-0">{mine.paused ? 'Your ride is hidden' : 'You are sharing'}</b><button type="button" aria-pressed={snap} className={`shrink-0 ${chip(snap)}`} onClick={() => snapTo(!snap)}>Auto-snap GPS: {snap ? 'On' : 'Off'}</button></div>
              <div className="flex flex-wrap gap-1">{['Boarding now', 'Stuck at signal', 'Packed coach', 'Exam mode', 'Low battery', 'Headphones on', 'Gate 2', 'Near lift', 'Exit side'].map((t) => <button key={t} className={chip(mine.note === t)} onClick={() => tooSoon() ? setMsg('Wait a few seconds') : patch({ note: t })}>{t}</button>)}</div>
              <Entry id="mc-note" max={79} placeholder="Note or fare split" action="Post" submit={(v) => tooSoon() ? setMsg('Wait a few seconds') : patch({ note: v })} />
              <NearPicker prefs={mine.route_prefs} origin={mine.origin} dest={mine.dest} value={mine.last_station} onPick={(id) => { if (tooSoon()) setMsg('Wait a few seconds'); else { snapTo(false); patch({ last_station: id, updated_at: stamp() }); } }} />
              {snap && gps && <p role="status" className="text-xs opacity-70">{gps}</p>}
            </> : <>
              <h3 className="mc-label">Share my ride</h3>
              <span className="block">From</span><StationPicker single label="Enter departure station" stations={live} selected={origin ? [origin] : []} onPick={setOrigin} />
              <span className="block">To</span><StationPicker single label="Enter destination station" stations={live} selected={dest ? [dest] : []} onPick={setDest} />
              <button className="underline" disabled={!from || !to} onClick={() => { setOrigin(from); setDest(to); }}>Use active route</button>
              <span className="block">Duration</span><div className="flex gap-1">{[30, 60, 120, 240].map((m) => <button key={m} className={chip(length === m)} onClick={() => setLength(m)}>{m < 60 ? '30m' : `${m / 60}h`}</button>)}</div>
              
              <button className="mc-accent w-full rounded-lg py-2.5 font-medium" disabled={busy || !path(origin, dest).length || !viewers.length} onClick={async () => { const now = new Date(); if (await run(db.from('rides').upsert({ user_id: me, origin, dest, viewers, route_prefs: { ...prefs, legs: legs(origin, dest, prefs) }, paused: load('mc-share-defaults', { ghost: false }).ghost, note: null, last_station: null, started_at: now.toISOString(), updated_at: now.toISOString(), expires_at: new Date(+now + length * 60000).toISOString() }))) setViewers([]); }}>Start sharing</button>
            </>}
          </div>
          <div className="space-y-3">
{!mine && <div className="mc-card"><fieldset className="space-y-1">
                <legend>Share with ({viewers.length}/10)</legend>
                {!friends.length && <p className="opacity-60">Accept a friend first.</p>}
                <div className="flex flex-wrap gap-1">{friends.map((id) => <button type="button" key={id} aria-pressed={viewers.includes(id)} className={chip(viewers.includes(id))} onClick={() => setViewers((v) => v.includes(id) ? v.filter((x) => x !== id) : [...v, id].slice(0, 10))}><Face url={face(id)} color={tint(id)} name={who(id)} />{who(id)}</button>)}</div>
                <div className="flex flex-wrap items-center gap-1">{circles.map((c) => <button type="button" key={c.id} className={chip(circle === c.id)} onClick={() => { setCircle(c.id); setViewers(c.members.filter((m) => friends.includes(m)).slice(0, 10)); }}>{c.name}</button>)}<button type="button" className="underline" onClick={() => setViewers(friends.slice(0, 10))}>All friends</button><button type="button" className="underline" onClick={() => { setViewers([]); setCircle(''); }}>Clear</button></div>
                <details><summary className="cursor-pointer">Manage circles{pending && ' (Circles migration pending)'}</summary>
                  <div className="space-y-2 pt-2">
                    <p className="opacity-60">Pick friends above, then save them.</p>
                    <Entry id="mc-circle-new" placeholder="New circle, e.g. College crew" action="Create" submit={(n) => run(db.from('circles').insert({ name: n, members: viewers }))} />
                    {circles.some((c) => c.id === circle) && <>
                      <Entry id="mc-circle-name" placeholder="Rename selected circle" action="Rename" submit={(n) => run(db.from('circles').update({ name: n }).eq('id', circle))} />
                      <div className="flex gap-3"><button type="button" className="underline" onClick={() => run(db.from('circles').update({ members: viewers }).eq('id', circle))}>Save selection to circle</button><button type="button" className="underline" onClick={() => run(db.from('circles').delete().eq('id', circle))}>Delete circle</button></div>
                    </>}
                  </div>
                </details>
              </fieldset></div>}
          {!others.length && <p className="opacity-60">No friends are sharing a ride right now.</p>}
          {others.map((r) => { const a = about(r, mine ?? (from && to ? { ...r, origin: from, dest: to, last_station: null, route_prefs: prefs } : undefined)); return (
            <div key={r.user_id} className={card}>
              <Face color={tint(r.user_id)} url={face(r.user_id)} name={who(r.user_id)} /><b>{who(r.user_id)}</b>{a.cross && <span className="text-blue-400"> {a.cross}</span>}
              <p>{station(r.origin)} to {station(r.dest)}, ~{a.eta} min left from {station(progress(r).at)}</p>
              {a.change && <p>{a.change}</p>}
              {r.last_station && <p>Last seen near {station(r.last_station)} · {mins(r.updated_at)}m ago{mins(r.updated_at) > 10 && ' (stale)'}</p>}
              <p className="opacity-60">{r.note} · ends in {Math.max(0, -mins(r.expires_at))}m</p>
            </div>); })}
<PinsToggle />
</div>
</div>
        </> : <>
          <FriendRequests me={me} onChange={refresh} />
          {!links.length && <p className="opacity-60">Add a friend by their handle.</p>}
          {links.map((l) => { const o = l.a === me ? l.b : l.a, pair = { a: l.a, b: l.b }, remove = () => run(db.from('friendships').delete().match(pair)); return (
            <div key={o} className="flex items-center gap-2">
              <span className="flex-1 truncate"><Face color={tint(o)} url={face(o)} name={who(o)} />{who(o)} <span className="opacity-50">@{people.find((x) => x.id === o)?.handle} · {o.slice(-4)}</span>{l.status === 'pending' && (l.a === me ? ' (sent)' : ' (request)')}</span>
              {l.status === 'pending' && l.b === me && <><button className={chip(true)} onClick={() => run(db.from('friendships').update({ status: 'accepted' }).match(pair))}>Accept</button><button className={chip(false)} onClick={remove}>Decline</button></>}
              <details className="relative"><summary className="cursor-pointer list-none px-2">⋯</summary><div className="flex gap-1"><button className={chip(false)} onClick={remove}>Remove</button><button className={chip(false)} onClick={async () => { if (await run(db.from('blocks').insert({ blocked: o }))) remove(); }}>Block</button></div></details>
            </div>); })}
          {blocked.length > 0 && <details><summary className="cursor-pointer">Blocked ({blocked.length})</summary>{blocked.map((id) => <div key={id} className="flex justify-between py-1"><span>{who(id)}</span><button className="underline" onClick={() => run(db.from('blocks').delete().eq('blocked', id))}>Unblock</button></div>)}</details>}
        </>}
        
      </>}
      </div>
      {mine && tab === 'Live' && <div className="flex gap-2 border-t mc-edge pt-2">
        <button disabled={busy} className="flex-1 rounded-xl mc-accent py-2 font-semibold text-white" onClick={() => patch({ paused: !mine.paused })}>{mine.paused ? 'Resume' : 'Ghost'}</button>
        <button disabled={busy} className="flex-1 rounded-xl bg-red-600 py-2 font-semibold text-white" onClick={() => setConfirm(true)}>Stop</button>
      </div>}
      {confirm && mine && createPortal(<div className="fixed inset-0 z-[1400] flex items-end justify-center bg-black/60 p-3 md:items-center" onClick={() => setConfirm(false)}>
        <div role="alertdialog" aria-modal="true" aria-label="Stop sharing your ride?" className="panel w-full max-w-sm space-y-3 !rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
          <b>Stop sharing your ride?</b>
          <p>{station(mine.origin)} to {station(mine.dest)}, visible to {mine.viewers.map(who).join(', ')}.</p>
          <div className="flex gap-2"><button autoFocus className="field flex-1" onClick={() => setConfirm(false)}>Keep sharing</button><button className="flex-1 rounded-xl bg-red-600 py-2 text-white" onClick={() => { setConfirm(false); setRides((all) => all.filter((r) => r.user_id !== me)); run(db!.from('rides').delete().eq('user_id', me!)); }}>Stop sharing</button></div>
        </div>
      </div>, document.body)}
    </aside></div>, document.body)}
  </>
  );
}
