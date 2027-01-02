'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { db } from '@/lib/social';

// Also used on its own to ask for the code after sign-in (gate).
export default function Security({ gate }: { gate?: () => void }) {
  const [methods, setMethods] = useState<string[]>([]);
  const [factor, setFactor] = useState('');
  const [setup, setSetup] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [msg, setMsg] = useState('');
  const refresh = useCallback(async () => {
    const [u, f] = await Promise.all([db!.auth.getUser(), db!.auth.mfa.listFactors()]);
    setMethods(u.data.user?.identities?.map((i) => i.provider) ?? []);
    setFactor(f.data?.totp[0]?.id ?? '');
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const value = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget, v = String(new FormData(form).get('v')); form.reset(); return v; };
  const verify = async (e: FormEvent<HTMLFormElement>) => {
    const code = value(e);
    const { error } = await db!.auth.mfa.challengeAndVerify({ factorId: setup?.id ?? factor, code });
    if (error) return setMsg(error.message);
    setSetup(null); setMsg('Verified'); await refresh(); gate?.();
  };
  const enroll = async () => {
    const all = (await db!.auth.mfa.listFactors()).data?.all ?? [];
    for (const old of all.filter((x) => x.status === 'unverified')) await db!.auth.mfa.unenroll({ factorId: old.id });
    const { data, error } = await db!.auth.mfa.enroll({ factorType: 'totp' });
    if (error) setMsg(error.message); else setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };
  const codeForm = <form className="flex gap-2" onSubmit={verify}><input name="v" className="field min-w-0" inputMode="numeric" autoComplete="one-time-code" aria-label="6 digit code" placeholder="6-digit code" pattern="[0-9]{6}" required /><button className="field !w-auto">Verify</button></form>;
  if (gate) return <div className="space-y-2"><p>Enter the code from your authenticator app.</p>{codeForm}{msg && <p role="status">{msg}</p>}<button type="button" className="underline" onClick={() => db!.auth.signOut()}>Sign out</button></div>;
  return (
    <div className="space-y-3">
      <p className="min-h-8">{!methods.length ? <span className="inline-block h-6 w-48 rounded-full bg-white/10" /> : <>{methods.includes('google') && <span className="mr-2 rounded-full border border-current/25 px-2">Google</span>}{methods.includes('email') && <span className="mr-2 rounded-full border border-current/25 px-2">Email + Password</span>}<span className="rounded-full border border-current/25 px-2">2FA: {factor ? 'On' : 'Off'}</span></>}</p>
      <form className="flex gap-2" onSubmit={async (e) => { const password = value(e); const { error } = await db!.auth.updateUser({ password }); setMsg(error?.message ?? 'Password saved'); refresh(); }}><input name="v" type="password" className="field min-w-0" autoComplete="new-password" aria-label="New password" placeholder="Set or change password" minLength={8} required /><button className="field !w-auto">Save</button></form>
      {!methods.includes('google') && <button type="button" className="field" onClick={async () => { const { error } = await db!.auth.linkIdentity({ provider: 'google', options: { redirectTo: `${location.origin}/friends` } }); if (error) setMsg(error.message); }}>Link Google account</button>}
      {(setup || factor) && <p className="text-amber-400">Save your authenticator backup. If you lose it, an admin reset in Supabase is required.</p>}
      {setup ? <><img src={setup.qr} alt="Authenticator QR code" className="size-40 bg-white p-2" /><p className="break-all">Manual key: {setup.secret}</p>{codeForm}</>
        : factor ? <button type="button" className="field" onClick={async () => { const { error } = await db!.auth.mfa.unenroll({ factorId: factor }); setMsg(error?.message ?? '2FA turned off'); await db!.auth.refreshSession(); refresh(); }}>Turn off 2FA</button>
        : <button type="button" className="field" onClick={enroll}>Set up authenticator app</button>}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
