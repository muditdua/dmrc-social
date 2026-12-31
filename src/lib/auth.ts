import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'mcp_admin';
export const SESSION_SECONDS = 8 * 3600;

/** Constant-time comparison. Hashing first makes the lengths equal. Unset secrets never match. */
export function safeEqual(given: string | null | undefined, secret: string | undefined): boolean {
  if (!given || !secret) return false;
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(given), hash(secret));
}

const sign = (expires: number) => createHmac('sha256', `${process.env.ADMIN_PASSWORD}\n${process.env.MCP_SECRET ?? ''}`).update(String(expires)).digest('base64url');

export const makeSession = () => {
  const expires = Date.now() + SESSION_SECONDS * 1000;
  return `${expires}.${sign(expires)}`;
};

export function validSession(value: string | undefined): boolean {
  if (!value || !process.env.ADMIN_PASSWORD) return false;
  const [expires, mac] = value.split('.');
  return Number(expires) > Date.now() && safeEqual(mac, sign(Number(expires)));
}
