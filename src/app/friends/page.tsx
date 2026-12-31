'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key, { auth: { storageKey: 'mc-auth' } }) : null;
type Profile = { id: string; handle: string };
type Link = { a: string; b: string; status: 'pending' | 'accepted' };
type Ride = { user_id: string; origin: string; dest: string; note: string | null; expires_at: string; updated_at: string };
const box = 'w-full rounded-lg border border-current/25 bg-transparent p-2';
const btn = 'rounded-lg border border-current/25 px-3 py-2';

export default function Friends() {
  const [session, setSession] = useState<Session | null>(null);
  const [people, setPeople] = useState<Profile[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [rides, setRides] = useState<Ride[]>([]);
  const [msg, setMsg] = useState('');
  const me = session?.user.id;

  const refresh = useCallback(async () => {
    if (!db || !me) return;
    const [p, l, r] = await Promise.all([db.from('profiles').select(), db.from('friendships').select(), db.from('rides').select().gt('expires_at', new Date().toISOString())]);
    setPeople(p.data ?? []); setLinks(l.data ?? []); setRides(r.data ?? []);
  }, [me]);

  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((_, s) => setSession(s));
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!db || !me) return;
    refresh();
    const ch = db.channel('mc-rides').on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, refresh).subscribe();
    const t = setInterval(refresh, 60000);
    return () => { clearInterval(t); db.removeChannel(ch); };
  }, [me, refresh]);

  if (!db) return <main className="p-4">Friends isn’t configured yet. Add the Supabase variables from .env.example and redeploy.</main>;
  if (!me) return <main className="p-4"><button className={btn} onClick={() => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href } })}>Sign in with Google</button></main>;

  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await q; setMsg(error?.message ?? 'Done'); refresh(); };
  const submit = (fn: (f: Record<string, string>) => void) => (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); fn(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>); };
  const name = (id: string) => people.find((p) => p.id === id)?.handle ?? '…';
  const mine = rides.find((r) => r.user_id === me);
  const friends = links.filter((l) => l.status === 'accepted').map((l) => (l.a === me ? l.b : l.a));

  return (
    <main className="mx-auto h-dvh max-w-md space-y-4 overflow-y-auto p-4">
      <a href="/">Back to map</a>
      <p role="status" className="h-6 truncate">{msg}</p>
      {!people.some((p) => p.id === me) ? (
        <form onSubmit={submit((f) => run(db.from('profiles').insert({ id: me, handle: f.handle })))} className="space-y-2">
          <input name="handle" required pattern="[a-z0-9_]{3,20}" placeholder="Choose a handle" className={box} />
          <button className={btn}>Save handle</button>
        </form>
      ) : (<>
        <form onSubmit={submit((f) => { const p = people.find((x) => x.handle === f.handle); if (p) run(db.from('friendships').insert({ b: p.id })); else setMsg('No such handle'); })} className="flex gap-2">
          <input name="handle" required placeholder="Friend’s handle" className={box} />
          <button className={btn}>Add</button>
        </form>
        <ul className="space-y-2">{links.map((l) => { const other = l.a === me ? l.b : l.a; return (
          <li key={other} className="flex items-center gap-2">
            <span className="flex-1 truncate">{name(other)} ({l.status})</span>
            {l.status === 'pending' && l.b === me && <button className={btn} onClick={() => run(db.from('friendships').update({ status: 'accepted' }).match({ a: l.a, b: me }))}>Accept</button>}
            <button className={btn} onClick={() => run(db.from('friendships').delete().match({ a: l.a, b: l.b }))}>Remove</button>
            <button className={btn} onClick={async () => { await db.from('blocks').insert({ blocked: other }); run(db.from('friendships').delete().match({ a: l.a, b: l.b })); }}>Block</button>
          </li>); })}</ul>
        <form onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); run(db.from('rides').upsert({ user_id: me, origin: d.get('origin'), dest: d.get('dest'), note: d.get('note'), viewers: d.getAll('viewer'), expires_at: new Date(Date.now() + Number(d.get('mins')) * 60000).toISOString(), updated_at: new Date().toISOString() })); }} className="space-y-2">
          <h2>Share a ride</h2>
          <input name="origin" required maxLength={59} placeholder="From station" className={box} />
          <input name="dest" required maxLength={59} placeholder="To station" className={box} />
          <input name="note" maxLength={79} list="tags" placeholder="Status or meetup note" className={box} />
          <datalist id="tags">{['Boarding now', 'Stuck at signal', 'Packed coach', 'Exam mode', 'Low battery', 'Headphones on'].map((t) => <option key={t} value={t} />)}</datalist>
          {friends.map((id) => <label key={id} className="mr-3 inline-block"><input type="checkbox" name="viewer" value={id} /> {name(id)}</label>)}
          <select name="mins" className={box}>{[30, 60, 120, 240].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select>
          <button className={btn}>Start sharing</button>
          <button type="button" className={btn} disabled={!mine} onClick={() => run(db.from('rides').delete().eq('user_id', me))}>Stop sharing</button>
        </form>
        <ul>{rides.map((r) => <li key={r.user_id}>{name(r.user_id)}: {r.origin} to {r.dest}. {r.note} (updated {new Date(r.updated_at).toLocaleTimeString()})</li>)}</ul>
        <button className={btn} onClick={() => db.auth.signOut()}>Sign out</button>
      </>)}
    </main>
  );
}
