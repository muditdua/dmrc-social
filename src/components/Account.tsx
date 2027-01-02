'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { lines } from '@/data/lines';
import { db } from '@/lib/social';
import { load, save } from '@/lib/storage';

export default function Account() {
  const [open, setOpen] = useState(false);
  const [uid, setUid] = useState('');
  const [me, setMe] = useState<{ handle: string; name: string | null; avatar_url: string | null } | null>(null);
  const [msg, setMsg] = useState('');
  const [prefs, setPrefs] = useState({ mins: 60, ghost: false });
  const box = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  // Show the last known avatar at once; Supabase then confirms or clears it.
  useEffect(() => setMe(load('mc-account', null)), []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('pointerdown', away, true); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc); };
  }, [open]);
  const refresh = useCallback(async () => {
    if (db && uid) {
      const { data, error } = await db.from('profiles').select('handle,name,avatar_url').eq('id', uid).maybeSingle();
      if (!error) { setMe(data); save('mc-account', data); }
    }
  }, [uid]);
  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((_, s) => { setUid(s?.user.id ?? ''); if (!s) { setMe(null); save('mc-account', null); } });
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { if (open) { refresh(); setPrefs(load('mc-share-defaults', { mins: 60, ghost: false })); } }, [open, refresh]);
  if (!db) return null;
  const done = async (error: { message: string } | null, ok = 'Profile saved') => { setMsg(error?.message ?? ok); await refresh(); };
  const prefer = (next: typeof prefs) => { setPrefs(next); save('mc-share-defaults', next); };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    const { error } = await db!.from('profiles').update({ name: String(f.get('name')).trim() || null, handle: String(f.get('handle')) }).eq('id', uid);
    if (error) form.reset(); // roll the fields back to the saved values
    done(error);
  };
  // Crop to a square and shrink in the browser, so uploads stay tiny.
  const upload = async (file?: File) => {
    if (!file) return;
    try {
      const img = await createImageBitmap(file), side = Math.min(img.width, img.height);
      const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
      canvas.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
      await store(canvas);
    } catch { setMsg('Could not read that image'); }
  };
  const store = async (canvas: HTMLCanvasElement) => {
    try {
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.8));
      if (!blob) return setMsg('Could not read that image');
      const path = `${uid}/avatar`;
      const { error } = await db!.storage.from('avatars').upload(path, blob, { upsert: true, contentType: blob.type });
      if (error) return setMsg(error.message);
      done((await db!.from('profiles').update({ avatar_url: `${db!.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}` }).eq('id', uid)).error, 'Avatar saved');
    } catch { setMsg('Could not read that image'); }
  };
  const remove = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (new FormData(e.currentTarget).get('confirm') !== me?.handle) return setMsg('Handle does not match');
    await db!.storage.from('avatars').remove([`${uid}/avatar`]);
    const { error } = await db!.rpc('delete_account');
    if (error) return setMsg(error.message);
    await db!.auth.signOut({ scope: 'local' }); setOpen(false);
  };
  const face = me?.avatar_url
    ? <img src={me.avatar_url} alt="" className="size-full rounded-full object-cover" />
    : <b>{(me?.name || me?.handle || '?').slice(0, 1).toUpperCase()}</b>;
  return (<>
    <button ref={trigger} className="panel absolute right-[11rem] top-3 z-[900] flex size-10 items-center justify-center !rounded-full" aria-label="Account" onClick={() => { setMsg(''); setOpen(!open); }}>{face}</button>
    {open && <div ref={box} role="dialog" aria-label="Account" className="panel absolute right-3 top-16 z-[1250] max-h-[calc(100dvh-5rem)] w-72 space-y-3 overflow-y-auto !rounded-2xl p-3 text-sm">
      <button className="float-right px-2 text-lg" aria-label="Close" onClick={() => setOpen(false)}>×</button>
      <b>Account</b>
      {msg && <p role="status">{msg}</p>}
      {!uid ? <button className="field" onClick={() => db!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/friends` } })}>Sign in with Google</button>
      : !me ? <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); const handle = String(new FormData(e.currentTarget).get('handle')); done((await db!.from('profiles').insert({ id: uid, handle })).error); }}>
          <input name="handle" aria-label="Choose a handle" placeholder="Choose a handle (a-z, 0-9, _)" autoComplete="off" required pattern="[a-z0-9_]{3,20}" className="field" />
          <button className="field">Save handle</button>
        </form>
      : <>
        <p className="opacity-60">Avatar: photos and colours save immediately.</p>
        <label className="flex items-center gap-2"><span className="flex size-12 items-center justify-center rounded-full border border-current/25">{face}</span><input type="file" accept="image/*" className="min-w-0" onChange={(e) => upload(e.target.files?.[0])} /></label>
        <div className="flex gap-2">{lines.slice(0, 7).map((l) => <button type="button" key={l.id} aria-label={`${l.name} avatar`} className="size-7 rounded-full" style={{ background: l.color }} onClick={() => {
          const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), c = canvas.getContext('2d')!;
          c.fillStyle = l.color; c.fillRect(0, 0, 256, 256);
          c.fillStyle = '#fff'; c.font = 'bold 128px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText((me.name || me.handle).slice(0, 1).toUpperCase(), 128, 136);
          store(canvas);
        }} />)}</div>
        <form key={me.handle + me.name} onSubmit={submit} className="space-y-2">
          <input name="name" aria-label="Display name" placeholder="Display name" autoComplete="off" maxLength={30} defaultValue={me.name ?? ''} className="field" />
          <input name="handle" aria-label="Handle" autoComplete="off" required pattern="[a-z0-9_]{3,20}" defaultValue={me.handle} className="field" />
          <button className="field">Save profile</button>
        </form>
        <select aria-label="Default ride duration" className="field" value={prefs.mins} onChange={(e) => prefer({ ...prefs, mins: +e.target.value })}>{[30, 60, 120, 240].map((m) => <option key={m} value={m}>Default ride: {m} minutes</option>)}</select>
        <label className="flex gap-2"><input type="checkbox" checked={prefs.ghost} onChange={(e) => prefer({ ...prefs, ghost: e.target.checked })} /> Start rides in Ghost mode</label>
        <button className="field" onClick={() => db!.auth.signOut()}>Sign out</button>
        <form onSubmit={remove} className="space-y-2"><p>Delete account: type your handle. This cannot be undone.</p><input name="confirm" aria-label="Confirm handle" autoComplete="off" required className="field" /><button className="field text-red-400">Delete account</button></form>
      </>}
    </div>}
  </>);
}
