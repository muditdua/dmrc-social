import { safeEqual } from '@/lib/auth';
import { handleMcp } from '@/lib/mcpServer';
import { open, originOf } from '@/lib/oauth';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'WWW-Authenticate',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id',
};
const reply = (status: number, error: string) => Response.json({ error }, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });

function allowed(request: Request) {
  const bearer = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (safeEqual(bearer ?? new URL(request.url).searchParams.get('key'), process.env.MCP_SECRET)) return true;
  return !!open('token', bearer); // issued by /api/oauth/token; never accepted from the URL
}
function challenge(request: Request) {
  const response = reply(401, 'Unauthorized');
  response.headers.set('WWW-Authenticate', `Bearer resource_metadata="${originOf(request)}/.well-known/oauth-protected-resource"`);
  return response;
}

export async function POST(request: Request) {
  if (!allowed(request)) return challenge(request);
  const response = await handleMcp(request);
  const headers = new Headers(response.headers);
  Object.entries(CORS).forEach(([k, v]) => headers.set(k, v));
  headers.set('Cache-Control', 'no-store');
  return new Response(response.body, { status: response.status, headers });
}
// No sessions, so there is no stream to open or close.
export async function GET(request: Request) {
  return allowed(request) ? reply(405, 'Use POST') : challenge(request);
}
export const DELETE = GET;
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
