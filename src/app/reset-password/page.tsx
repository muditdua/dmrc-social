'use client';
import { useState } from 'react';
import { db } from '@/lib/social';

export default function Reset() {
  const [msg, setMsg] = useState('');
  return (
    <main className="mx-auto max-w-sm space-y-3 p-4">
      <h1>Set a new password</h1>
      <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); const password = String(new FormData(e.currentTarget).get('v')); const r = await db?.auth.updateUser({ password }); setMsg(!r ? 'Accounts aren’t configured.' : r.error?.message ?? 'Password saved.'); }}>
        <input name="v" type="password" className="field" autoComplete="new-password" aria-label="New password" minLength={8} required />
        <button className="field">Save password</button>
      </form>
      <p role="status">{msg}</p>
      <a href="/" className="underline">Back to map</a>
    </main>
  );
}
