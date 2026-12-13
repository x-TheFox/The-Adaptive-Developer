import { NextResponse } from 'next/server';
import { z } from 'zod';
import { login, validateSession } from '@/lib/auth/admin';
import {
  getOAuthClient,
  issueAuthorizationCode,
  matchesRegisteredRedirectUri,
  normalizeRequestedScope,
  resolveMcpOrigin,
} from '@/lib/mcp/oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AuthorizeActionSchema = z.object({
  action: z.enum(['approve', 'deny']),
  clientId: z.string().min(1).max(2048),
  redirectUri: z.string().min(1).max(4096),
  codeChallenge: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/, 'Invalid PKCE code_challenge'),
  codeChallengeMethod: z.literal('S256'),
  state: z.string().max(8192).optional(),
  scope: z.string().max(1024).optional(),
  resource: z.string().max(2048).optional(),
  username: z.string().optional(),
  password: z.string().optional(),
});

function isSameOriginRequest(request: Request, expectedOrigin: string): boolean {
  const originHeader = request.headers.get('origin');
  if (!originHeader) return true;
  try {
    const reqOrigin = new URL(originHeader).origin;
    return reqOrigin === expectedOrigin;
  } catch {
    return false;
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const expectedOrigin = resolveMcpOrigin(request);
  if (!isSameOriginRequest(request, expectedOrigin)) {
    return NextResponse.json(
      { success: false, error: 'Cross-origin authorization submission is not allowed.' },
      { status: 403 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const parsed = AuthorizeActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid OAuth authorization parameters.',
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const client = await getOAuthClient(input.clientId, input.redirectUri);
  if (!client || !matchesRegisteredRedirectUri(input.redirectUri, client.redirectUris)) {
    return NextResponse.json(
      {
        success: false,
        error: 'Unknown MCP client or unverified redirect_uri.',
      },
      { status: 400 }
    );
  }

  if (input.resource) {
    try {
      const resourceOrigin = new URL(input.resource).origin;
      if (
        resourceOrigin !== expectedOrigin &&
        resourceOrigin !== 'https://samadrian.pro' &&
        resourceOrigin !== 'https://www.samadrian.pro'
      ) {
        return NextResponse.json(
          { success: false, error: 'Invalid target resource indicator.' },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json(
        { success: false, error: 'Malformed resource URL.' },
        { status: 400 }
      );
    }
  }

  const redirectTarget = new URL(input.redirectUri);

  if (input.action === 'deny') {
    redirectTarget.searchParams.set('error', 'access_denied');
    redirectTarget.searchParams.set('error_description', 'Owner denied connector access.');
    if (input.state) redirectTarget.searchParams.set('state', input.state);
    return NextResponse.json({ success: true, redirectUrl: redirectTarget.toString() });
  }

  // Ensure owner authentication via existing Admin Studio session OR fresh login
  const activeSession = await validateSession();
  if (!activeSession) {
    const username = input.username?.trim() ?? '';
    const password = input.password ?? '';
    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: 'Enter your Admin Studio username and password.' },
        { status: 401 }
      );
    }

    const authResult = await login(username, password);
    if (!authResult.success) {
      return NextResponse.json(
        { success: false, error: authResult.error || 'Invalid credentials.' },
        { status: 401 }
      );
    }
  }

  const code = await issueAuthorizationCode({
    clientId: client.clientId,
    redirectUri: input.redirectUri,
    codeChallenge: input.codeChallenge,
    scope: normalizeRequestedScope(input.scope),
    resource: input.resource,
  });

  redirectTarget.searchParams.set('code', code);
  if (input.state) redirectTarget.searchParams.set('state', input.state);

  return NextResponse.json({
    success: true,
    redirectUrl: redirectTarget.toString(),
  });
}
