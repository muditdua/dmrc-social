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
      {uid ? <button type="button" className="field" aria-pressed={email} onClick={toggle}>Requests by my email: {email ? 'On' : 'Off'}</button> : <p>Sign in to change who can send you requests.</p>}
      <button type="button" className="field" aria-pressed={prefs.ghost} onClick={() => prefer({ ...prefs, ghost: !prefs.ghost })}>Start rides in Ghost mode: {prefs.ghost ? 'On' : 'Off'}</button>
      <select aria-label="Default ride duration" className="field" value={prefs.mins} onChange={(e) => prefer({ ...prefs, mins: +e.target.value })}>{[30, 60, 120, 240].map((m) => <option key={m} value={m}>Default ride: {m} minutes</option>)}</select>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
