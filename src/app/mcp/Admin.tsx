'use client';
import { useEffect, useState, type FormEvent } from 'react';

type State = { authed: boolean; loginEnabled: boolean; mcpReady?: boolean };
const api = (body?: object, method = body ? 'POST' : 'GET', query = '') =>
  fetch(`/api/mcp-auth${query}`, { method, cache: 'no-store', headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });

function Copy({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div>
      <div className="text-xs opacity-60">{label}</div>
      <div className="flex gap-2">
        <code className="field min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-xs">{value}</code>
        <button type="button" className="field !w-20 shrink-0" onClick={() => navigator.clipboard.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}>{done ? 'Copied' : 'Copy'}</button>
      </div>
    </div>
  );
}

export default function Admin() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');
  const [secret, setSecret] = useState('');
  const [result, setResult] = useState('');
  const [host, setHost] = useState('');
  const refresh = () => api().then((r) => r.json()).then(setState).catch(() => setError('Could not reach the server.'));
  useEffect(() => { setHost(window.location.origin); refresh(); }, []);
  // Return to an OAuth request after login. Only our authorize path, so this cannot redirect elsewhere.
  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get('next');
    if (state?.authed && next?.startsWith('/api/oauth/authorize?')) window.location.replace(next);
  }, [state?.authed]);

  const field = (e: FormEvent<HTMLFormElement>, name: string) => String(new FormData(e.currentTarget).get(name) ?? '');
  const login = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const response = await api({ password: field(e, 'password') });
    setError(response.ok ? '' : 'Wrong password.');
    if (response.ok) refresh();
  };
  const test = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = { from: field(e, 'from'), to: field(e, 'to') };
    setResult('Working…');
    const data = await (await api({ test: body })).json().catch(() => null);
    const text: string | undefined = data?.result?.content?.[0]?.text;
    setResult(text ?? JSON.stringify(data, null, 2));
  };
  const logout = async () => { await api(undefined, 'DELETE'); setSecret(''); setResult(''); refresh(); };
  const url = `${host}/api/mcp`;

  return (
    <main className="h-dvh overflow-y-auto bg-[#0b0b0d] p-4 text-sm text-zinc-100">
      <div className="panel mx-auto max-w-xl space-y-4 p-5">
        <h1 className="text-lg font-semibold">Delhi Metro MCP</h1>
        {error && <p role="alert" className="text-red-400">{error}</p>}
        {!state && <p>Loading…</p>}
        {state && !state.authed && (state.loginEnabled ? (
          <form onSubmit={login} className="space-y-2">
            <input className="field" type="password" name="password" aria-label="Admin password" placeholder="Admin password" autoComplete="current-password" required />
            <button className="field">Log in</button>
          </form>
        ) : <p>Set <code>ADMIN_PASSWORD</code> in the environment to enable this page.</p>)}
        {state?.authed && (
          <>
            <p>Endpoint status: <b className={state.mcpReady ? 'text-emerald-400' : 'text-amber-400'}>{state.mcpReady ? 'ready' : 'MCP_SECRET is not set'}</b></p>
            <Copy label="Endpoint" value={url} />
            <Copy label="Header" value={`Authorization: Bearer ${secret || '<MCP_SECRET>'}`} />
            <Copy label="Link with key (shows up in server logs; prefer the header)" value={`${url}?key=${secret ? encodeURIComponent(secret) : '<MCP_SECRET>'}`} />
            <button type="button" className="field" disabled={!state.mcpReady} onClick={async () => setSecret(secret ? '' : (await (await api(undefined, 'GET', '?reveal=1')).json()).secret ?? '')}>{secret ? 'Hide secret' : 'Reveal secret'}</button>
            <form onSubmit={test} className="space-y-2 border-t border-white/10 pt-3">
              <b>Test plan_metro_route</b>
              <input className="field" name="from" aria-label="From" placeholder="From station" required />
              <input className="field" name="to" aria-label="To" placeholder="To station" required />
              <button className="field">Run</button>
            </form>
            {result && <pre className="field max-h-80 overflow-auto whitespace-pre-wrap text-xs">{result}</pre>}
            <button type="button" className="field" onClick={logout}>Log out</button>
          </>
        )}
      </div>
    </main>
  );
}
