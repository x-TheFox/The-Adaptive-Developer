import { validateSession } from '@/lib/auth/admin';
import {
  getOAuthClient,
  matchesRegisteredRedirectUri,
  normalizeRequestedScope,
} from '@/lib/mcp/oauth';
import { AuthorizeClient, AuthorizeErrorView } from './AuthorizeClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface AuthorizePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

export default async function OAuthAuthorizePage({
  searchParams,
}: AuthorizePageProps) {
  const params = await searchParams;

  const responseType = firstParam(params.response_type);
  const clientId = firstParam(params.client_id);
  const redirectUri = firstParam(params.redirect_uri);
  const codeChallenge = firstParam(params.code_challenge);
  const codeChallengeMethod = firstParam(params.code_challenge_method);
  const state = firstParam(params.state);
  const scope = normalizeRequestedScope(firstParam(params.scope));
  const resource = firstParam(params.resource);

  if (responseType !== 'code') {
    return (
      <AuthorizeErrorView
        title="Unsupported response_type"
        detail="Only OAuth 2.1 authorization code grants (response_type=code) are supported."
      />
    );
  }

  if (!clientId || !redirectUri) {
    return (
      <AuthorizeErrorView
        title="Missing client_id or redirect_uri"
        detail="The connecting app did not provide required OAuth client identification parameters."
      />
    );
  }

  if (
    !codeChallenge ||
    codeChallengeMethod !== 'S256' ||
    !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)
  ) {
    return (
      <AuthorizeErrorView
        title="PKCE S256 Required"
        detail="OAuth 2.1 requires a valid SHA-256 PKCE code_challenge and code_challenge_method=S256."
      />
    );
  }

  const client = await getOAuthClient(clientId, redirectUri);
  if (!client) {
    return (
      <AuthorizeErrorView
        title="Unrecognized MCP Client"
        detail="This client must register via Dynamic Client Registration (/api/oauth/register) or present an HTTPS Client ID Metadata Document."
      />
    );
  }

  if (!matchesRegisteredRedirectUri(redirectUri, client.redirectUris)) {
    return (
      <AuthorizeErrorView
        title="Redirect URI Mismatch"
        detail="The requested callback URL does not match any redirect_uri registered for this client."
      />
    );
  }

  let redirectHost = redirectUri;
  try {
    const parsedRedirect = new URL(redirectUri);
    redirectHost = parsedRedirect.host || `${parsedRedirect.protocol}//${parsedRedirect.pathname}`;
  } catch {
    // fallback to full string
  }

  const activeSession = await validateSession();

  return (
    <AuthorizeClient
      clientId={client.clientId}
      clientName={client.clientName}
      redirectUri={redirectUri}
      redirectHost={redirectHost}
      codeChallenge={codeChallenge}
      codeChallengeMethod="S256"
      state={state}
      scope={scope}
      resource={resource}
      hasActiveSession={activeSession !== null}
    />
  );
}
