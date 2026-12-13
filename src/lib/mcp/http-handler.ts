import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createPortfolioMcpServer } from './server';
import {
  authorizeMcpRequest,
  buildWwwAuthenticateHeader,
  MCP_CORS_HEADERS,
  resolveMcpOrigin,
} from './oauth';

export type McpEndpointPath = '/mcp' | '/api/mcp';

function withCorsHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(MCP_CORS_HEADERS)) {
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
        ...MCP_CORS_HEADERS,
        ...extraHeaders,
      },
    }
  );
}

async function requireMcpAuth(
  request: Request,
  endpointPath: McpEndpointPath
): Promise<Response | null> {
  const auth = await authorizeMcpRequest(request);
  if (auth) {
    return null;
  }

  const origin = resolveMcpOrigin(request);
  const wwwAuthenticate = buildWwwAuthenticateHeader(origin, endpointPath);

  return jsonRpcErrorResponse(
    401,
    -32001,
    'Unauthorized: Provide a valid OAuth Bearer token or MCP_API_KEY',
    { 'WWW-Authenticate': wwwAuthenticate }
  );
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

export async function handleMcpPost(
  request: Request,
  endpointPath: McpEndpointPath
): Promise<Response> {
  const authError = await requireMcpAuth(request, endpointPath);
  if (authError) return authError;

  return handleStatelessMcpRequest(request);
}

export async function handleMcpGet(
  request: Request,
  endpointPath: McpEndpointPath
): Promise<Response> {
  const authError = await requireMcpAuth(request, endpointPath);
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

export async function handleMcpDelete(
  request: Request,
  endpointPath: McpEndpointPath
): Promise<Response> {
  const authError = await requireMcpAuth(request, endpointPath);
  if (authError) return authError;

  return handleStatelessMcpRequest(request);
}

export function handleMcpOptions(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      Allow: 'GET, POST, DELETE, OPTIONS',
      ...MCP_CORS_HEADERS,
    },
  });
}
