import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import { planRoute } from './planRoute';

/** Stateless: a fresh server and transport for every request, so it suits serverless functions. */
export async function handleMcp(request: Request): Promise<Response> {
  const server = new McpServer({ name: 'delhi-metro', version: '1.0.0' });
  const station = z.string().min(1).max(100);
  server.registerTool('plan_metro_route', {
    title: 'Plan a Delhi Metro route',
    description: 'Route between two Delhi NCR metro stations (DMRC, Noida Aqua Line, Gurugram Rapid Metro) with time, changes, fares and a link.',
    inputSchema: {
      from: station, to: station,
      fewestChanges: z.boolean().default(false), includePlanned: z.boolean().default(false),
      avoidCrowded: z.boolean().default(false), avoidWalks: z.boolean().default(false),
      excludedStations: z.array(station).max(30).optional(),
    },
  }, async (input) => {
    try {
      const result = planRoute(input, new URL(request.url).origin);
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: (error as Error).message }] };
    }
  });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(request);
}
