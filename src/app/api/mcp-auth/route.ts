import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE, SESSION_SECONDS, makeSession, safeEqual, validSession } from '@/lib/auth';
import { handleMcp } from '@/lib/mcpServer';

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const cookie = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };

export async function GET(request: NextRequest) {
  const authed = validSession(request.cookies.get(COOKIE)?.value);
  const reveal = authed && request.nextUrl.searchParams.get('reveal') === '1';
  return json({
    authed,
    loginEnabled: !!process.env.ADMIN_PASSWORD,
    mcpReady: authed ? !!process.env.MCP_SECRET : undefined,
    secret: reveal ? process.env.MCP_SECRET : undefined,
  });
}

/** {password} logs in; {test: {from, to}} runs the tool for a logged-in admin. */
export async function POST(request: NextRequest) {
  // Refuse cross-site posts as well as relying on SameSite.
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== request.headers.get('host')) return json({ error: 'Cross-site request refused' }, 403);
  const body = await request.json().catch(() => ({}));
  if (body.test) {
    if (!validSession(request.cookies.get(COOKIE)?.value)) return json({ error: 'Log in first' }, 401);
    // Same handler as /api/mcp, called on the server so the secret never reaches the browser.
    const response = await handleMcp(new Request(new URL('/api/mcp', request.nextUrl.origin), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'plan_metro_route', arguments: { from: String(body.test.from), to: String(body.test.to) } } }),
    }));
    return json(await response.json(), response.status);
  }
  if (!safeEqual(body.password, process.env.ADMIN_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 1000)); // slows guessing; not a full rate limit
    return json({ error: 'Wrong password' }, 401);
  }
  const response = json({ authed: true });
  response.cookies.set(COOKIE, makeSession(), { ...cookie, maxAge: SESSION_SECONDS });
  return response;
}

export function DELETE() {
  const response = json({ authed: false });
  response.cookies.set(COOKIE, '', { ...cookie, maxAge: 0 });
  return response;
}
