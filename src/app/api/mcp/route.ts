import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { validateBearerSecret } from '@/lib/auth/api-key';
import { createPortfolioMcpServer } from '@/lib/mcp';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL || 'https://samadrian.pro';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version',
};

function withCorsHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonRpcErrorResponse(
  status: number,
  code: number,
  message: string,
  extraHeaders?: Record<string, string>
): Response {
  return Response.json(
    {
      jsonrpc: '2.0',
      error: { code, message },
      id: null,
    },
    {
      status,
      headers: {
        ...CORS_HEADERS,
        ...extraHeaders,
      },
    }
  );
}

function requireMcpBearerAuth(request: Request): Response | null {
  if (!validateBearerSecret(request, process.env.MCP_API_KEY)) {
    return jsonRpcErrorResponse(
      401,
      -32001,
      'Unauthorized: Invalid or missing MCP_API_KEY bearer token',
      { 'WWW-Authenticate': 'Bearer realm="portfolio-mcp"' }
    );
  }
  return null;
}

async function handleStatelessMcpRequest(request: Request): Promise<Response> {
  const server = createPortfolioMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    return withCorsHeaders(response);
  } catch (error) {
    console.error('MCP Streamable HTTP transport error:', error);
    return jsonRpcErrorResponse(
      500,
      -32603,
      'Internal error while handling MCP request'
    );
  } finally {
    await server.close().catch(() => undefined);
  }
}

export async function POST(request: Request): Promise<Response> {
  const authError = requireMcpBearerAuth(request);
  if (authError) return authError;

  return handleStatelessMcpRequest(request);
}

export async function GET(request: Request): Promise<Response> {
  const authError = requireMcpBearerAuth(request);
  if (authError) return authError;

  // Stateless Streamable HTTP servers on serverless functions do not maintain
  // long-lived GET SSE notification streams; MCP clients accept 405 per spec.
  return jsonRpcErrorResponse(
    405,
    -32000,
    'Method not allowed: stateless MCP server does not support standalone GET SSE streams. Use POST for JSON-RPC requests.',
    { Allow: 'POST, DELETE, OPTIONS' }
  );
}

export async function DELETE(request: Request): Promise<Response> {
  const authError = requireMcpBearerAuth(request);
  if (authError) return authError;

  return handleStatelessMcpRequest(request);
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: {
      Allow: 'GET, POST, DELETE, OPTIONS',
      ...CORS_HEADERS,
    },
  });
}
