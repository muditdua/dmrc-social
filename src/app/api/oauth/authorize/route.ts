import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE, validSession } from '@/lib/auth';
import { CODE_SECONDS, checkAuthRequest, originOf, seal } from '@/lib/oauth';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (body: string, status = 200) => new NextResponse(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect to Delhi Metro MCP</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#0b0b0d;color:#f4f4f5;font:15px system-ui,sans-serif}main{width:min(340px,90vw);border:1px solid #ffffff1c;border-radius:16px;background:#121214;padding:20px}button{width:100%;margin-top:10px;padding:10px;border-radius:8px;border:1px solid #ffffff2e;background:transparent;color:inherit;font:inherit;cursor:pointer}button[value=allow]{background:#2563eb;border-color:#2563eb}code{overflow-wrap:anywhere}p{opacity:.8}</style><main>${body}</main>`,
  { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "frame-ancestors 'none'" } },
);
const signedIn = (request: NextRequest) => validSession(request.cookies.get(COOKIE)?.value);
const ready = () => !!process.env.MCP_SECRET && !!process.env.ADMIN_PASSWORD;
const toLogin = (request: NextRequest, params: URLSearchParams) =>
  NextResponse.redirect(new URL(`/mcp?next=${encodeURIComponent(`/api/oauth/authorize?${params}`)}`, originOf(request)), 303);

export function GET(request: NextRequest) {
  if (!ready()) return page('<p>OAuth is not configured on this server.</p>', 503);
  const params = request.nextUrl.searchParams;
  const auth = checkAuthRequest(params);
  if (typeof auth === 'string') return page(`<p>${esc(auth)}</p>`, 400);
  if (!signedIn(request)) return toLogin(request, params);
  const hidden = [...params].map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
  return page(`<h2>Connect Gemini to Delhi Metro MCP?</h2><p>Access will be sent to <code>${esc(new URL(auth.redirect_uri).host)}</code>. Allow only if you started this.</p>
<form method="post" action="/api/oauth/authorize">${hidden}<button name="decision" value="allow">Allow</button><button name="decision" value="deny">Deny</button></form>`);
}

export async function POST(request: NextRequest) {
  if (!ready()) return page('<p>OAuth is not configured on this server.</p>', 503);
  // Only our own consent page may submit this.
  if (request.headers.get('origin') !== originOf(request)) return page('<p>Cross-site request refused.</p>', 403);
  const form = new URLSearchParams([...(await request.formData())].map(([k, v]) => [k, String(v)]));
  const decision = form.get('decision');
  form.delete('decision');
  const auth = checkAuthRequest(form);
  if (typeof auth === 'string') return page(`<p>${esc(auth)}</p>`, 400);
  if (!signedIn(request)) return toLogin(request, form);
  const back = new URL(auth.redirect_uri);
  if (decision === 'allow') back.searchParams.set('code', seal('code', auth, CODE_SECONDS));
  else back.searchParams.set('error', 'access_denied');
  if (auth.state) back.searchParams.set('state', auth.state);
  return NextResponse.redirect(back, 303);
}
