import { createHash, createHmac } from 'node:crypto';
import { safeEqual } from './auth';

export const CODE_SECONDS = 300;
export const TOKEN_SECONDS = 86400 * 30;

/** The public origin, also behind Vercel's proxy. */
export function originOf(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? url.host;
  const proto = request.headers.get('x-forwarded-proto') ?? url.protocol.slice(0, -1);
  return `${proto.split(',')[0]}://${host}`;
}

// The type is part of the signature, so a code can never be used as a token.
const mac = (type: string, body: string) => createHmac('sha256', process.env.MCP_SECRET!).update(`${type}.${body}`).digest('base64url');

export function seal(type: 'code' | 'token', data: object, seconds: number): string {
  const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + seconds * 1000 })).toString('base64url');
  return `${body}.${mac(type, body)}`;
}

export function open<T>(type: 'code' | 'token', value: string | null | undefined): T | null {
  if (!value || !process.env.MCP_SECRET) return null;
  const [body, signature] = value.split('.');
  if (!body || !safeEqual(signature, mac(type, body))) return null;
  const data = JSON.parse(Buffer.from(body, 'base64url').toString());
  return data.exp > Date.now() ? data : null;
}

export const pkceMatches = (verifier: string, challenge: string) =>
  /^[A-Za-z0-9._~-]{43,128}$/.test(verifier) && safeEqual(createHash('sha256').update(verifier).digest('base64url'), challenge);

export interface AuthRequest { client_id: string; redirect_uri: string; state: string; code_challenge: string }

/** Returns the validated request, or a message saying what is wrong. Never redirect on an error. */
export function checkAuthRequest(p: URLSearchParams): AuthRequest | string {
  const get = (k: string) => p.get(k) ?? '';
  const [client_id, redirect_uri, state, code_challenge] = ['client_id', 'redirect_uri', 'state', 'code_challenge'].map(get);
  if (!client_id || client_id.length > 200) return 'Missing or invalid client_id.';
  const fixed = process.env.OAUTH_CLIENT_ID;
  if (fixed && client_id !== fixed) return 'Unknown client_id.';
  let target: URL;
  try { target = new URL(redirect_uri); } catch { return 'Invalid redirect_uri.'; }
  const local = ['localhost', '127.0.0.1'].includes(target.hostname);
  if (!(target.protocol === 'https:' || (local && target.protocol === 'http:')) || target.username || target.hash) return 'redirect_uri must be an https address.';
  if (get('response_type') !== 'code') return 'response_type must be code.';
  if (get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(code_challenge)) return 'PKCE with S256 is required.';
  return { client_id, redirect_uri, state, code_challenge };
}
