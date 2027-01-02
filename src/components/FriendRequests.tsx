'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { db } from '@/lib/social';
import { onSync, ping } from '@/lib/sync';
import Face from './Face';

type Person = { id: string; handle: string; name: string | null; avatar_url: string | null };
type Req = { id: string; requester_id: string; recipient_id: string };
const who = (p?: Person) => (p ? `${p.name || p.handle} @${p.handle} · ${p.id.slice(-4)}` : 'Someone');

export default function FriendRequests({ me, onChange }: { me: string; onChange: () => void }) {
  const [reqs, setReqs] = useState<Req[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [code, setCode] = useState<{ code: string; expires_at: string } | null>(null);
  const [invite, setInvite] = useState<{ code: string; person?: Person } | null>(null);
  const [msg, setMsg] = useState('');
  const refresh = useCallback(async () => {
    if (!db) return;
    const [r, p, c] = await Promise.all([db.from('friend_requests').select('id,requester_id,recipient_id').eq('status', 'pending'), db.from('profiles').select('id,handle,name,avatar_url'), db.from('pairing_codes').select('code,expires_at').maybeSingle()]);
    if (r.error) return setMsg('Friend requests need the latest schema.sql.');
    setReqs(r.data); setPeople(p.data ?? []); setCode(c.data && Date.parse(c.data.expires_at) > Date.now() ? c.data : null);
  }, []);
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 30000), off = onSync(refresh);
    const pending = sessionStorage.getItem('mc-invite');
    if (pending) db?.rpc('preview_code', { c: pending }).then(({ data }) => setInvite({ code: pending, person: (data as Person[] | null)?.[0] }));
    return () => { clearInterval(timer); off(); };
  }, [refresh]);
  const done = async (error?: { message: string } | null, text = '') => { setMsg(error?.message ?? text); ping(); await refresh(); onChange(); };
  const send = async (how: string, value: string) => { const { data, error } = await db!.rpc('request_friend', { how, value }); done(error, data as string); };
  const clearInvite = () => { sessionStorage.removeItem('mc-invite'); setInvite(null); };
  const submit = (how: string) => (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget; send(how, String(new FormData(form).get('v'))); form.reset(); };
  const btn = 'rounded-full border border-current/25 px-3 py-1';
  return (
    <div className="space-y-2">
      {msg && <p role="status" className="text-xs">{msg}</p>}
      {invite && <div className="rounded-xl border border-current/15 p-2">
        {invite.person ? <><Face url={invite.person.avatar_url} name={who(invite.person)} />{who(invite.person)}<div className="flex gap-2 pt-1"><button className={btn} onClick={() => { send('invite_link', invite.code); clearInvite(); }}>Send request</button><button className={btn} onClick={clearInvite}>Not now</button></div></>
          : <p>This invite is not valid or has expired. <button className="underline" onClick={clearInvite}>Dismiss</button></p>}
      </div>}
      {code ? <p>Your code <b>{code.code}</b>, until {new Date(code.expires_at).toLocaleTimeString()}. <button className="underline" onClick={() => navigator.clipboard.writeText(`${location.origin}/invite/${code.code}`).then(() => setMsg('Invite link copied'), () => setMsg(`${location.origin}/invite/${code.code}`))}>Copy link</button></p> : null}
      <button className={btn} onClick={async () => done((await db!.rpc('new_code')).error)}>{code ? 'Regenerate code' : 'Create pairing code'}</button>
      <form className="flex gap-2" onSubmit={submit('code')}><input name="v" aria-label="Friend’s code" placeholder="Friend’s code" autoComplete="off" required maxLength={8} className="field min-w-0 flex-1" /><button className={btn}>Send</button></form>
      <form className="flex gap-2" onSubmit={submit('email')}><input name="v" type="email" aria-label="Friend’s exact email" placeholder="Or their exact email" autoComplete="off" required className="field min-w-0 flex-1" /><button className={btn}>Send</button></form>
      {reqs.map((r) => { const mine = r.requester_id === me, p = people.find((x) => x.id === (mine ? r.recipient_id : r.requester_id)); return (
        <div key={r.id} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate">{mine ? 'Sent to ' : ''}{who(p)}</span>
          {mine ? <button className={btn} onClick={async () => done((await db!.from('friend_requests').delete().eq('id', r.id)).error)}>Cancel</button>
            : [true, false].map((accept) => <button key={String(accept)} className={btn} onClick={async () => done((await db!.rpc('answer_request', { req: r.id, accept })).error)}>{accept ? 'Accept' : 'Decline'}</button>)}
        </div>); })}
    </div>
  );
}
