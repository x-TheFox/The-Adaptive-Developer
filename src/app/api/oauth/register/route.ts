import { MCP_CORS_HEADERS, registerOAuthClient } from '@/lib/mcp/oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        error: 'invalid_client_metadata',
        error_description: 'Request body must be valid JSON.',
      },
      { status: 400, headers: MCP_CORS_HEADERS }
    );
  }

  const result = await registerOAuthClient(body);
  if (!result.ok) {
    return Response.json(
      {
        error: result.error,
        error_description: result.errorDescription,
      },
      { status: result.status, headers: MCP_CORS_HEADERS }
    );
  }

  return Response.json(result.data, {
    status: 201,
    headers: {
      'Cache-Control': 'no-store',
      ...MCP_CORS_HEADERS,
    },
  });
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
}
