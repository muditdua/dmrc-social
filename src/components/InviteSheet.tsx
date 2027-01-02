'use client';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { db } from '@/lib/social';
import { ping } from '@/lib/sync';
import Face from './Face';

type Info = { id: string; handle: string; name: string | null; avatar_url: string | null; state: string; until: string | null };

export default function InviteSheet() {
  const [code, setCode] = useState('');
  const [uid, setUid] = useState('');
  const [info, setInfo] = useState<Info | null>(null);
  const [msg, setMsg] = useState('Checking invite…');
  const [needHandle, setNeedHandle] = useState(false);
  useEffect(() => {
    setCode(sessionStorage.getItem('mc-invite') ?? '');
    const sub = db?.auth.onAuthStateChange((_, s) => setUid(s?.user.id ?? ''));
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  const look = useCallback(async () => {
    if (!db || !code || !uid) return;
    const me = await db.from('profiles').select('id').eq('id', uid).maybeSingle();
    if (!me.data) return setNeedHandle(true);
    setNeedHandle(false);
    const { data, error } = await db.rpc('invite_info', { c: code });
    const row = (data as Info[] | null)?.[0] ?? null;
    setInfo(row);
    setMsg(error?.message ?? (row ? '' : 'This invite is not valid, has expired, or you have tried too many codes this hour.'));
  }, [code, uid]);
  useEffect(() => { look(); }, [look]);
  if (!code) return null;
  const close = () => { sessionStorage.removeItem('mc-invite'); setCode(''); };
  const send = async () => {
    const { data, error } = await db!.rpc('request_friend', { how: 'invite_link', value: code });
    ping();
    await look();
    setMsg(error?.message ?? (data as string));
  };
  const note: Record<string, string> = {
    cooldown: `Declined recently. Requests are paused until ${info?.until ? new Date(info.until).toLocaleString() : 'later'} (7-day cooldown). They can still send you a request.`,
    pending: 'Your request is waiting for them.', incoming: 'They already sent you a request. Accept it in Friends.', friends: 'You are already friends.',
  };
  const btn = 'flex-1 rounded-xl border border-current/25 py-2';
  return createPortal(
    <div className="fixed inset-0 z-[1450] flex items-end justify-center bg-black/60 p-3 md:items-center">
      <div role="dialog" aria-modal="true" aria-label="Friend invite" className="panel w-full max-w-sm space-y-3 !rounded-2xl p-4 text-sm">
        <b>Friend invite</b>
        {!db ? <p>Friends isn’t configured.</p>
          : !uid ? <><p>Sign in to see who invited you.</p><button className="field" onClick={() => db!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/friends` } })}>Sign in with Google</button></>
          : needHandle ? <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); const handle = String(new FormData(e.currentTarget).get('h')); const { error } = await db!.from('profiles').insert({ id: uid, handle }); if (error) setMsg(error.message); else look(); }}><p>Choose your handle first.</p><input name="h" aria-label="Your handle" autoComplete="off" required pattern="[a-z0-9_]{3,20}" className="field" /><button className="field">Save handle</button></form>
          : info && <p><Face url={info.avatar_url} name={info.name || info.handle} />{info.name || info.handle} @{info.handle} · {info.id.slice(-4)}</p>}
        {uid && (msg || (info && note[info.state])) && <p role="status">{(info && note[info.state]) || msg}</p>}
        <div className="flex gap-2">{info?.state === 'none' && <button className={`${btn} bg-blue-600 text-white`} onClick={send}>Send request</button>}<button className={btn} onClick={close}>Dismiss</button></div>
      </div>
    </div>, document.body);
}
