import { originOf } from '@/lib/oauth';

// Served at /.well-known/oauth-* through the rewrites in next.config.ts.
export async function GET(request: Request, { params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const origin = originOf(request);
  const documents: Record<string, object> = {
    'protected-resource': { resource: `${origin}/api/mcp`, authorization_servers: [origin] },
    'authorization-server': {
      issuer: origin,
      authorization_endpoint: `${origin}/api/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic', 'none'],
    },
  };
  const found = documents[doc];
  return Response.json(found ?? { error: 'Not found' }, { status: found ? 200 : 404, headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' } });
}
