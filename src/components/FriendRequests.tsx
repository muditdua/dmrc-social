'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { db } from '@/lib/social';
import { onSync, ping } from '@/lib/sync';
import Face from './Face';

type Person = { id: string; handle: string; name: string | null; avatar_url: string | null; tag?: string | null };
type Req = { id: string; requester_id: string; recipient_id: string; status: string; responded_at: string | null };
const who = (p?: Person) => (p ? `${p.name || p.handle} @${p.handle} · ${p.tag}` : 'Someone');

export default function FriendRequests({ me, onChange }: { me: string; onChange: () => void }) {
  const [reqs, setReqs] = useState<Req[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [code, setCode] = useState<{ code: string; expires_at: string } | null>(null);
  const [msg, setMsg] = useState('');
  const refresh = useCallback(async () => {
    if (!db) return;
    const [r, p, c] = await Promise.all([db.from('friend_requests').select('id,requester_id,recipient_id,status,responded_at').in('status', ['pending', 'declined']), db.from('profiles').select('id,handle,name,avatar_url,tag'), db.from('pairing_codes').select('code,expires_at').maybeSingle()]);
    if (r.error) return setMsg('Friend requests need the latest schema.sql.');
    setReqs((r.data as Req[]).filter((q) => q.status === 'pending' || (q.requester_id === me && Date.now() - Date.parse(q.responded_at ?? '') < 6048e5))); setPeople(p.data ?? []); setCode(c.data && Date.parse(c.data.expires_at) > Date.now() ? c.data : null);
  }, [me]);
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 30000), off = onSync(refresh);
    return () => { clearInterval(timer); off(); };
  }, [refresh]);
  const done = async (error?: { message: string } | null, text = '') => { setMsg(error?.message ?? text); ping(); await refresh(); onChange(); };
  const send = async (how: string, value: string) => { const { data, error } = await db!.rpc('request_friend', { how, value }); done(error, data as string); };
  const submit = (how: string) => (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget; send(how, String(new FormData(form).get('v'))); form.reset(); };
  const [declining, setDeclining] = useState('');
  const btn = 'rounded-full border border-current/25 px-3 py-1';
  return (
    <div className="space-y-2">
      {msg && <p role="status" className="text-xs">{msg}</p>}
      {code ? <p>Your code <b>{code.code}</b>, until {new Date(code.expires_at).toLocaleTimeString()}. <button className="underline" onClick={() => navigator.clipboard.writeText(`${location.origin}/invite/${code.code}`).then(() => setMsg('Invite link copied'), () => setMsg(`${location.origin}/invite/${code.code}`))}>Copy link</button></p> : null}
      {code && <button className={btn} onClick={async () => done((await db!.from('pairing_codes').delete().eq('owner', me)).error, 'Code revoked')}>Revoke</button>}
      <button className={btn} onClick={async () => done((await db!.rpc('new_code')).error)}>{code ? 'Regenerate code' : 'Create pairing code'}</button>
      <form className="flex gap-2" onSubmit={submit('code')}><input name="v" aria-label="Friend’s code" placeholder="Friend’s code" autoComplete="off" required maxLength={8} className="field min-w-0 flex-1" /><button className={btn}>Send</button></form>
      <form className="flex gap-2" onSubmit={submit('email')}><input name="v" type="email" aria-label="Friend’s exact email" placeholder="Or their exact email" autoComplete="off" required className="field min-w-0 flex-1" /><button className={btn}>Send</button></form>
      {reqs.map((r) => { const mine = r.requester_id === me, p = people.find((x) => x.id === (mine ? r.recipient_id : r.requester_id)); return (
        <div key={r.id} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate">{mine ? 'Sent to ' : ''}{p && <Face url={p.avatar_url} name={p.name || p.handle} />}{who(p)}</span>
          {r.status === 'declined' ? <span className="text-xs opacity-60">Declined. Paused until {new Date(Date.parse(r.responded_at!) + 6048e5).toLocaleDateString()}</span>
            : mine ? <button className={btn} onClick={async () => done((await db!.from('friend_requests').delete().eq('id', r.id)).error)}>Cancel</button>
            : <><button className={btn} onClick={async () => done((await db!.rpc('answer_request', { req: r.id, accept: true })).error)}>Accept</button>
              <button className={btn} onClick={async () => { if (declining !== r.id) return setDeclining(r.id); done((await db!.rpc('answer_request', { req: r.id, accept: false })).error, 'Declined. Their requests pause for 7 days; you can still send them one.'); }}>{declining === r.id ? 'Confirm decline' : 'Decline'}</button></>}
        </div>); })}
    </div>
  );
}
