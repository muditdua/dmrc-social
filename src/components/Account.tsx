'use client';
import { useExclusive } from '@/lib/overlay';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { lines } from '@/data/lines';
import Cropper from './Cropper';
import { db } from '@/lib/social';
import { load, save } from '@/lib/storage';

export default function Account() {
  const [open, setOpen] = useState(false);
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [showEmail, setShowEmail] = useState(false);
  const [danger, setDanger] = useState(false);
  const [me, setMe] = useState<{ handle: string; name: string | null; avatar_url: string | null; avatar_color?: string | null; allow_email_requests?: boolean } | null>(null);
  const [msg, setMsg] = useState('');
  const box = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  // Show the last known avatar at once; Supabase then confirms or clears it.
  useEffect(() => setMe(load('mc-account', null)), []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest('[data-cropper]') && !box.current?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('pointerdown', away, true); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc); };
  }, [open]);
  const [draft, setDraft] = useState<{ blob: Blob; url: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [removed, setRemoved] = useState(false);
  const [color, setColor] = useState<string | null>(null);
  useEffect(() => { if (!open) { setDanger(false); setShowEmail(false); setDraft(null); setDirty(false); setFile(null); setRemoved(false); setColor(null); } }, [open]);
  const refresh = useCallback(async () => {
    if (db && uid) {
      const { data, error } = await db.from('profiles').select('handle,name,avatar_url,avatar_color,allow_email_requests').eq('id', uid).maybeSingle();
      if (!error) { setMe(data); save('mc-account', data); }
    }
  }, [uid]);
  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((_, s) => { setUid(s?.user.id ?? ''); setEmail(s?.user.email ?? ''); if (!s) { setMe(null); save('mc-account', null); } });
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { if (open) { refresh(); } }, [open, refresh]);
  useExclusive('account', open, () => setOpen(false));
  if (!db) return null;
  const done = async (error: { message: string } | null, ok = 'Profile saved') => { setMsg(error?.message ?? ok); await refresh(); };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    const bucket = db!.storage.from('avatars'), path = `${uid}/a-${Date.now()}`;
    const changes: Record<string, string | null> = { name: String(f.get('name')).trim() || null, handle: String(f.get('handle')) };
    let failed: { message: string } | null = null;
    if (removed) changes.avatar_url = null;
    if (color) changes.avatar_color = color;
    if (draft) {
      failed = (await bucket.upload(path, draft.blob, { contentType: draft.blob.type })).error;
      changes.avatar_url = bucket.getPublicUrl(path).data.publicUrl;
    }
    if (!failed) failed = (await db!.from('profiles').update(changes).eq('id', uid)).error;
    if (draft || removed) {
      const old = (await bucket.list(uid)).data?.map((x) => `${uid}/${x.name}`) ?? [];
      const drop = failed ? (draft ? [path] : []) : old.filter((x) => x !== path);
      if (drop.length) await bucket.remove(drop);
    }
    if (failed) form.reset();
    setDraft(null); setDirty(false); setRemoved(false); setColor(null);
    done(failed);
  };
  const photo = draft?.url ?? (removed ? null : me?.avatar_url);
  const tint = color ?? me?.avatar_color;
  const remove = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (new FormData(e.currentTarget).get('confirm') !== me?.handle) return setMsg('Handle does not match');
    await db!.storage.from('avatars').remove((await db!.storage.from('avatars').list(uid)).data?.map((x) => `${uid}/${x.name}`) ?? []);
    const { error } = await db!.rpc('delete_account');
    if (error) return setMsg(error.message);
    await db!.auth.signOut({ scope: 'local' }); setOpen(false);
  };
  // Re-crop the saved photo by loading it back as a file.
  const adjust = async () => {
    try { setFile(new File([await (await fetch(photo!)).blob()], 'avatar')); } catch { setMsg('Could not load the photo'); }
  };
  const face = me?.avatar_url
    ? <img src={me.avatar_url} alt="" className="size-full rounded-full object-cover" />
    : <b className="flex size-full items-center justify-center rounded-full" style={{ background: me?.avatar_color ?? undefined }}>{(me?.name || me?.handle || '?').slice(0, 1).toUpperCase()}</b>;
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
        <div className="flex items-center gap-3">
          <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-current/25">{photo ? <img src={photo} alt="" className="size-full object-cover" /> : <b className="flex size-full items-center justify-center" style={{ background: tint ?? undefined }}>{(me.name || me.handle).slice(0, 1).toUpperCase()}</b>}</span>
          <div className="min-w-0">
            <b className="block truncate">{me.name || me.handle}</b>
            <span className="block truncate opacity-60">@{me.handle} · {uid.slice(-4)}</span>
            <button type="button" className="block max-w-full truncate opacity-60" aria-label="Show or hide email" onClick={() => setShowEmail(!showEmail)}>{showEmail ? email : email.replace(/^(.{2}).*@/, '$1•••@')}</button>
          </div>
        </div>
        <h3 className="text-xs font-semibold uppercase opacity-60">Profile</h3>
        <div className="flex flex-wrap items-center gap-3">
          <label className="cursor-pointer underline">Choose photo<input type="file" accept="image/*" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} /></label>
          {photo && <><button type="button" className="underline" onClick={adjust}>Adjust photo</button><button type="button" className="underline" onClick={() => { setDraft(null); setRemoved(true); }}>Remove photo</button></>}
        </div>
        {!photo && <div className="flex gap-2">{lines.slice(0, 7).map((l) => <button type="button" key={l.id} aria-label={`${l.name} colour`} aria-pressed={tint === l.color} className={`size-7 rounded-full ${tint === l.color ? 'ring-2 ring-white' : ''}`} style={{ background: l.color }} onClick={() => setColor(l.color)} />)}</div>}
        {file && <Cropper file={file} onCancel={() => setFile(null)} onUse={(blob, url) => { setDraft({ blob, url }); setRemoved(false); setFile(null); }} />}
        <form key={me.handle + me.name} onSubmit={submit} onChange={() => setDirty(true)} className="space-y-2">
          <input name="name" aria-label="Display name" placeholder="Display name" autoComplete="off" maxLength={30} defaultValue={me.name ?? ''} className="field" />
          <input name="handle" aria-label="Handle" autoComplete="off" required pattern="[a-z0-9_]{3,20}" defaultValue={me.handle} className="field" />
          {(draft || dirty || removed || color) && <p className="text-amber-400">Unsaved changes</p>}
          <button className="field">Save profile</button>
        </form>
        <h3 className="text-xs font-semibold uppercase opacity-60">Session</h3>
        <p className="opacity-60">Privacy and ride defaults are in Settings, under Privacy &amp; Rides.</p>
        <button className="field" onClick={() => db!.auth.signOut()}>Sign out</button>
        <h3 className="text-xs font-semibold uppercase opacity-60">Danger zone</h3>
        {!danger ? <button type="button" className="text-red-400 underline" onClick={() => setDanger(true)}>Delete account…</button>
          : <form onSubmit={remove} className="space-y-2"><p>Type your handle. This cannot be undone.</p><input name="confirm" aria-label="Confirm handle" autoComplete="off" required className="field" /><div className="flex gap-2"><button type="button" className="field" onClick={() => setDanger(false)}>Cancel</button><button className="field text-red-400">Delete account</button></div></form>}
      </>}
    </div>}
  </>);
}
