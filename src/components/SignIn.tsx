'use client';
import { useState, type FormEvent } from 'react';
import { db } from '@/lib/social';

export default function SignIn() {
  const [msg, setMsg] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  if (!db) return <p>Accounts aren’t configured yet.</p>;
  const back = () => `${location.origin}/friends`;
  const say = (error: { message: string } | null, ok = '') => setMsg(error?.message ?? ok);
  const signIn = async (e: FormEvent) => { e.preventDefault(); say((await db!.auth.signInWithPassword({ email, password })).error); };
  const signUp = async () => {
    if (password.length < 8) return setMsg('Use at least 8 characters.');
    const { data, error } = await db!.auth.signUp({ email, password, options: { emailRedirectTo: back() } });
    // Supabase does not say which method an existing address uses.
    if (!error && data.user?.identities?.length === 0) return setMsg('This email already has an account. If you used Google, sign in with Google, then set a password in Account → Security.');
    say(error, 'Check your email to confirm your account.');
  };
  const needEmail = (run: () => void) => () => (email ? run() : setMsg('Enter your email first.'));
  return (
    <div className="space-y-2">
      <button type="button" className="field" onClick={async () => say((await db!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back() } })).error)}>Continue with Google</button>
      <form className="space-y-2" onSubmit={signIn}>
        <input className="field" type="email" aria-label="Email" placeholder="Email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="field" type="password" aria-label="Password" placeholder="Password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="flex gap-2"><button className="field">Sign in</button><button type="button" className="field" onClick={needEmail(signUp)}>Sign up</button></div>
      </form>
      <div className="flex gap-3 underline">
        <button type="button" onClick={needEmail(async () => say((await db!.auth.signInWithOtp({ email, options: { emailRedirectTo: back() } })).error, 'Magic link sent.'))}>Email me a magic link</button>
        <button type="button" onClick={needEmail(async () => say((await db!.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` })).error, 'If the account exists, a reset link is on its way.'))}>Forgot password</button>
      </div>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
