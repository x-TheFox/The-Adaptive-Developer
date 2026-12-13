import {
  exchangeAuthorizationCode,
  exchangeRefreshToken,
  MCP_CORS_HEADERS,
} from '@/lib/mcp/oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function oauthError(
  status: number,
  error: string,
  errorDescription: string
): Response {
  return Response.json(
    { error, error_description: errorDescription },
    {
      status,
      headers: {
        'Cache-Control': 'no-store',
        Pragma: 'no-cache',
        ...MCP_CORS_HEADERS,
      },
    }
  );
}

function parseBasicCredentials(request: Request): {
  clientId?: string;
  clientSecret?: string;
} {
  const auth = request.headers.get('authorization');
  if (!auth || !/^Basic\s+/i.test(auth)) {
    return {};
  }

  try {
    const encoded = auth.replace(/^Basic\s+/i, '').trim();
    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    const colonIdx = decoded.indexOf(':');
    if (colonIdx === -1) return {};
    const rawId = decoded.slice(0, colonIdx);
    const rawSecret = decoded.slice(colonIdx + 1);
    const safeDecode = (val: string) => {
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    };
    return {
      clientId: safeDecode(rawId),
      clientSecret: safeDecode(rawSecret),
    };
  } catch {
    return {};
  }
}

async function parseTokenBody(
  request: Request
): Promise<Record<string, string> | null> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  const text = await request.text();

  if (contentType.includes('application/json')) {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const record: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string') record[k] = v;
      }
      return record;
    } catch {
      return null;
    }
  }

  // Default to RFC 6749 application/x-www-form-urlencoded
  try {
    const params = new URLSearchParams(text);
    const record: Record<string, string> = {};
    params.forEach((value, key) => {
      record[key] = value;
    });
    return record;
  } catch {
    return null;
  }
}

export async function POST(request: Request): Promise<Response> {
  const body = await parseTokenBody(request);
  if (!body) {
    return oauthError(400, 'invalid_request', 'Malformed token request payload.');
  }

  const basic = parseBasicCredentials(request);
  const clientId = body.client_id || basic.clientId;
  const clientSecret = body.client_secret || basic.clientSecret;
  const grantType = body.grant_type;

  if (grantType === 'authorization_code') {
    if (!clientId || !body.code || !body.redirect_uri || !body.code_verifier) {
      return oauthError(
        400,
        'invalid_request',
        'Missing required authorization_code parameters (client_id, code, redirect_uri, code_verifier).'
      );
    }

    const result = await exchangeAuthorizationCode({
      code: body.code,
      clientId,
      clientSecret,
      redirectUri: body.redirect_uri,
      codeVerifier: body.code_verifier,
      resource: body.resource,
    });

    if (!result.ok) {
      return oauthError(result.status, result.error, result.errorDescription);
    }

    return Response.json(result.data, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        Pragma: 'no-cache',
        ...MCP_CORS_HEADERS,
      },
    });
  }

  if (grantType === 'refresh_token') {
    if (!body.refresh_token) {
      return oauthError(400, 'invalid_request', 'Missing refresh_token.');
    }

    const result = await exchangeRefreshToken({
      refreshToken: body.refresh_token,
      clientId,
      clientSecret,
    });

    if (!result.ok) {
      return oauthError(result.status, result.error, result.errorDescription);
    }

    return Response.json(result.data, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        Pragma: 'no-cache',
        ...MCP_CORS_HEADERS,
      },
    });
  }

  return oauthError(
    400,
    'unsupported_grant_type',
    'Supported grant_type values are authorization_code and refresh_token.'
  );
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
}
