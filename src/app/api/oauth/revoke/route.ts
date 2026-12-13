import { MCP_CORS_HEADERS, revokeOAuthToken } from '@/lib/mcp/oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  const text = await request.text();
  let token = '';

  if (contentType.includes('application/json')) {
    try {
      const json = JSON.parse(text) as { token?: unknown };
      if (typeof json.token === 'string') token = json.token;
    } catch {
      return Response.json(
        { error: 'invalid_request', error_description: 'Invalid JSON payload.' },
        { status: 400, headers: MCP_CORS_HEADERS }
      );
    }
  } else {
    const params = new URLSearchParams(text);
    token = params.get('token') ?? '';
  }

  if (token) {
    await revokeOAuthToken(token);
  }

  // Per RFC 7009 Section 2.2, return 200 OK even if token was already invalid/revoked
  return new Response(null, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
      ...MCP_CORS_HEADERS,
    },
  });
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
}
