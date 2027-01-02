'use client';
import { useEffect, useState } from 'react';
import { db } from '@/lib/social';
import { load, save } from '@/lib/storage';

export default function PrivacyRides() {
  const [prefs, setPrefs] = useState({ mins: 60, ghost: false });
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    setPrefs(load('mc-share-defaults', { mins: 60, ghost: false }));
    db?.auth.getSession().then(async ({ data }) => {
      const id = data.session?.user.id;
      if (!id) return;
      const p = await db!.from('profiles').select('allow_email_requests').eq('id', id).maybeSingle();
      if (p.data) { setUid(id); setEmail(p.data.allow_email_requests); }
    });
  }, []);
  const prefer = (next: typeof prefs) => { setPrefs(next); save('mc-share-defaults', next); };
  const toggle = async () => {
    setEmail(!email);
    const { error } = await db!.from('profiles').update({ allow_email_requests: !email }).eq('id', uid);
    if (error) setEmail(email);
    setMsg(error?.message ?? 'Saved');
  };
  return (
    <div className="space-y-2">
      {uid ? <label className="flex items-center justify-between gap-3">Requests by my email<input type="checkbox" role="switch" checked={email} onChange={toggle} /></label> : <p>Sign in to change who can send you requests.</p>}
      <label className="flex items-center justify-between gap-3">Start rides in Ghost mode<input type="checkbox" role="switch" checked={prefs.ghost} onChange={() => prefer({ ...prefs, ghost: !prefs.ghost })} /></label>
      <div className="mc-card flex flex-wrap items-center justify-between gap-2">Default ride duration<div className="flex gap-1">{([[30, '30m'], [60, '60m'], [120, '2h'], [240, '4h']] as const).map(([m, text]) => <button type="button" key={m} aria-pressed={prefs.mins === m} className={`rounded-full px-3 py-1 ${prefs.mins === m ? 'bg-blue-600 text-white' : 'border border-current/25'}`} onClick={() => prefer({ ...prefs, mins: m })}>{text}</button>)}</div></div>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
