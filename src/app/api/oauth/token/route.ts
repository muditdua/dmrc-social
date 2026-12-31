import { safeEqual } from '@/lib/auth';
import { TOKEN_SECONDS, open, pkceMatches, seal, type AuthRequest } from '@/lib/oauth';

const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', Pragma: 'no-cache' };
const fail = (error: string, status = 400) => Response.json({ error }, { status, headers: HEADERS });

export async function POST(request: Request) {
  const form = new URLSearchParams(await request.text());
  let id = form.get('client_id') ?? '';
  let secret = form.get('client_secret') ?? '';
  const basic = request.headers.get('authorization')?.match(/^Basic (.+)$/i)?.[1];
  if (basic) {
    const text = Buffer.from(basic, 'base64').toString();
    const at = text.indexOf(':');
    try {
      id = decodeURIComponent(text.slice(0, at));
      secret = decodeURIComponent(text.slice(at + 1));
    } catch { return fail('invalid_client', 401); }
  }
  const { OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET } = process.env;
  if ((OAUTH_CLIENT_ID && id !== OAUTH_CLIENT_ID) || (OAUTH_CLIENT_SECRET && !safeEqual(secret, OAUTH_CLIENT_SECRET))) return fail('invalid_client', 401);
  if (form.get('grant_type') !== 'authorization_code') return fail('unsupported_grant_type');
  const code = open<AuthRequest>('code', form.get('code'));
  if (!code || code.client_id !== id || code.redirect_uri !== form.get('redirect_uri') || !pkceMatches(form.get('code_verifier') ?? '', code.code_challenge)) {
    return fail('invalid_grant');
  }
  return Response.json({ access_token: seal('token', { client_id: id }, TOKEN_SECONDS), token_type: 'Bearer', expires_in: TOKEN_SECONDS }, { headers: HEADERS });
}
export function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...HEADERS, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type' } });
}
