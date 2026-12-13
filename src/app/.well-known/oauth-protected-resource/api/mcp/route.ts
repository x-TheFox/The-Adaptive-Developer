import {
  buildProtectedResourceMetadata,
  MCP_CORS_HEADERS,
  resolveMcpOrigin,
} from '@/lib/mcp/oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const origin = resolveMcpOrigin(request);
  return Response.json(buildProtectedResourceMetadata(origin, '/api/mcp'), {
    headers: {
      'Cache-Control': 'public, max-age=300',
      ...MCP_CORS_HEADERS,
    },
  });
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
}
