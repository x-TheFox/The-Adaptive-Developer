import { createHash, randomBytes } from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { and, desc, eq, gt, isNull, lt, or } from 'drizzle-orm';
import { z } from 'zod';
import { db, isDatabaseReady } from '@/lib/db';
import { mcpOauthClients, mcpOauthCodes, mcpOauthTokens } from '@/lib/db/schema';
import { constantTimeTokenEqual, validateBearerSecret } from '@/lib/auth/api-key';

export const MCP_OAUTH_SCOPE = 'portfolio:admin';
export const MCP_ACCESS_TOKEN_TTL_SECONDS = 3600; // 1 hour
export const MCP_REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 3600; // 30 days
export const MCP_AUTH_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const ALLOWED_CUSTOM_REDIRECT_SCHEMES = new Set([
  'cursor:',
  'vscode:',
  'vscode-insiders:',
  'windsurf:',
  'claude:',
  'raycast:',
  'zed:',
  'chatgpt:',
]);

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export const MCP_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
};

export interface McpOAuthClientRecord {
  clientId: string;
  clientSecretHash: string | null;
  clientName: string;
  redirectUris: string[];
  grantTypes: string[];
  tokenEndpointAuthMethod: string;
  isMetadataClient: boolean;
}

export interface McpAuthContext {
  method: 'api_key' | 'oauth';
  scope: string;
  clientId?: string;
  clientName?: string;
  tokenId?: string;
}

export interface McpConnectorSummary {
  id: string;
  clientId: string;
  clientName: string;
  scope: string;
  resource: string | null;
  expiresAt: string;
  refreshExpiresAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  active: boolean;
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function randomToken(prefix: string): string {
  return `${prefix}${randomBytes(32).toString('hex')}`;
}

export function isAllowedHost(host: string): boolean {
  const hostname = host.split(':')[0]?.toLowerCase() ?? '';
  if (!hostname) return false;
  return (
    hostname === 'samadrian.pro' ||
    hostname === 'www.samadrian.pro' ||
    hostname.endsWith('.vercel.app') ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1'
  );
}

/**
 * Resolve the canonical external origin for discovery & WWW-Authenticate metadata.
 * Adapts across production (`https://samadrian.pro`), Vercel Preview URLs, and localhost.
 */
export function resolveMcpOrigin(request: Request): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const hostHeader = forwardedHost || request.headers.get('host')?.split(',')[0]?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();

  if (hostHeader && isAllowedHost(hostHeader)) {
    const isLocal =
      hostHeader.startsWith('localhost') || hostHeader.startsWith('127.0.0.1');
    const proto = forwardedProto === 'http' && isLocal ? 'http' : isLocal ? 'http' : 'https';
    return `${proto}://${hostHeader}`;
  }

  try {
    const parsed = new URL(request.url);
    if (isAllowedHost(parsed.host)) {
      return parsed.origin;
    }
  } catch {
    // ignore malformed URL
  }

  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://samadrian.pro').replace(/\/$/, '');
}

export function isAllowedRedirectUri(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === 'https:') {
      return parsed.hostname.length > 0;
    }
    if (parsed.protocol === 'http:') {
      return LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
    }
    return ALLOWED_CUSTOM_REDIRECT_SCHEMES.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export function matchesRegisteredRedirectUri(
  requestedUri: string,
  registeredUris: string[]
): boolean {
  if (!isAllowedRedirectUri(requestedUri)) {
    return false;
  }
  if (registeredUris.includes(requestedUri)) {
    return true;
  }

  // RFC 8252 Section 7.3: allow variable loopback port only if registered URI is loopback
  try {
    const reqUrl = new URL(requestedUri);
    if (reqUrl.protocol !== 'http:' || !LOOPBACK_HOSTS.has(reqUrl.hostname.toLowerCase())) {
      return false;
    }
    return registeredUris.some((candidate) => {
      try {
        const regUrl = new URL(candidate);
        return (
          regUrl.protocol === 'http:' &&
          LOOPBACK_HOSTS.has(regUrl.hostname.toLowerCase()) &&
          reqUrl.hostname.toLowerCase() === regUrl.hostname.toLowerCase() &&
          (!regUrl.port || regUrl.port === reqUrl.port) &&
          reqUrl.pathname === regUrl.pathname
        );
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

export function buildProtectedResourceMetadata(
  origin: string,
  endpointPath: '/mcp' | '/api/mcp' = '/mcp'
) {
  return {
    resource: `${origin}${endpointPath}`,
    authorization_servers: [origin],
    scopes_supported: [MCP_OAUTH_SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'Sam Adrian Portfolio MCP Server',
    resource_documentation: `${origin}/admin/mcp`,
  };
}

export function buildAuthorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    revocation_endpoint: `${origin}/api/oauth/revoke`,
    scopes_supported: [MCP_OAUTH_SCOPE],
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    token_endpoint_auth_methods_supported: [
      'none',
      'client_secret_post',
      'client_secret_basic',
    ],
    code_challenge_methods_supported: ['S256'],
    service_documentation: `${origin}/admin/mcp`,
    client_id_metadata_document_supported: true,
  };
}

export function buildWwwAuthenticateHeader(
  origin: string,
  endpointPath: '/mcp' | '/api/mcp',
  options?: { error?: string; errorDescription?: string }
): string {
  const metadataUrl = `${origin}/.well-known/oauth-protected-resource${endpointPath}`;
  const parts = [
    `Bearer realm="portfolio-mcp"`,
    `resource_metadata="${metadataUrl}"`,
    `scope="${MCP_OAUTH_SCOPE}"`,
  ];
  if (options?.error) {
    parts.push(`error="${options.error.replace(/"/g, '')}"`);
  }
  if (options?.errorDescription) {
    parts.push(`error_description="${options.errorDescription.replace(/"/g, '')}"`);
  }
  return parts.join(', ');
}

export function normalizeRequestedScope(scope?: string | null): string {
  if (!scope || !scope.trim()) {
    return MCP_OAUTH_SCOPE;
  }
  const tokens = scope
    .trim()
    .split(/\s+/)
    .filter((token) => token === MCP_OAUTH_SCOPE || token === 'portfolio:read');
  return tokens.length > 0 ? Array.from(new Set(tokens)).join(' ') : MCP_OAUTH_SCOPE;
}

/**
 * Verify PKCE S256 code_verifier against stored SHA-256 base64url code_challenge.
 */
export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(codeVerifier)) {
    return false;
  }
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) {
    return false;
  }
  const expectedChallenge = createHash('sha256')
    .update(codeVerifier, 'ascii')
    .digest('base64url');
  return constantTimeTokenEqual(expectedChallenge, codeChallenge);
}

const DynamicClientRegistrationSchema = z.object({
  client_name: z.string().trim().min(1).max(120).optional(),
  redirect_uris: z.array(z.string().trim().min(1)).min(1).max(20),
  grant_types: z.array(z.string()).optional(),
  response_types: z.array(z.string()).optional(),
  token_endpoint_auth_method: z
    .enum(['none', 'client_secret_post', 'client_secret_basic'])
    .optional(),
  scope: z.string().optional(),
});

export async function registerOAuthClient(rawBody: unknown): Promise<
  | {
      ok: true;
      data: {
        client_id: string;
        client_secret?: string;
        client_id_issued_at: number;
        client_secret_expires_at?: number;
        client_name: string;
        redirect_uris: string[];
        grant_types: string[];
        response_types: string[];
        token_endpoint_auth_method: 'none' | 'client_secret_post' | 'client_secret_basic';
        scope: string;
      };
    }
  | { ok: false; error: string; errorDescription: string; status: number }
> {
  if (!isDatabaseReady()) {
    return {
      ok: false,
      error: 'server_error',
      errorDescription: 'OAuth client storage is unavailable.',
      status: 503,
    };
  }

  const parsed = DynamicClientRegistrationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false,
      error: 'invalid_client_metadata',
      errorDescription: parsed.error.issues[0]?.message || 'Invalid client registration metadata.',
      status: 400,
    };
  }

  for (const uri of parsed.data.redirect_uris) {
    if (!isAllowedRedirectUri(uri)) {
      return {
        ok: false,
        error: 'invalid_redirect_uri',
        errorDescription: `Unsupported or insecure redirect_uri: ${uri}`,
        status: 400,
      };
    }
  }

  const authMethod = parsed.data.token_endpoint_auth_method ?? 'none';
  const clientId = randomToken('mcp_cli_').slice(0, 40);
  const clientSecret = authMethod === 'none' ? undefined : randomToken('mcp_sec_');
  const clientSecretHash = clientSecret ? sha256Hex(clientSecret) : null;
  const clientName = parsed.data.client_name || 'MCP Client';
  const issuedAt = Math.floor(Date.now() / 1000);

  await db.insert(mcpOauthClients).values({
    clientId,
    clientSecretHash,
    clientName,
    redirectUris: parsed.data.redirect_uris,
    grantTypes: ['authorization_code', 'refresh_token'],
    tokenEndpointAuthMethod: authMethod,
    isMetadataClient: false,
  });

  return {
    ok: true,
    data: {
      client_id: clientId,
      ...(clientSecret
        ? { client_secret: clientSecret, client_secret_expires_at: 0 }
        : {}),
      client_id_issued_at: issuedAt,
      client_name: clientName,
      redirect_uris: parsed.data.redirect_uris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: authMethod,
      scope: normalizeRequestedScope(parsed.data.scope),
    },
  };
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80:') || lower.startsWith('::ffff:')) return true;
    return false;
  }
  return true;
}

async function isSafePublicHttpsUrl(rawUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    if (net.isIP(host)) {
      return !isPrivateOrReservedIp(host);
    }
    const records = await dns.lookup(host, { all: true });
    if (records.length === 0) return false;
    return records.every((record) => !isPrivateOrReservedIp(record.address));
  } catch {
    return false;
  }
}

const CimdMetadataSchema = z.object({
  client_id: z.string().url(),
  client_name: z.string().trim().min(1).max(120).optional(),
  redirect_uris: z.array(z.string().trim().min(1)).min(1).max(20),
  token_endpoint_auth_method: z.literal('none').optional(),
});

async function resolveCimdClient(clientIdUrl: string): Promise<McpOAuthClientRecord | null> {
  if (!(await isSafePublicHttpsUrl(clientIdUrl))) {
    return null;
  }

  try {
    const response = await fetch(clientIdUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;

    const text = await response.text();
    if (text.length > 65_536) return null;

    const json = JSON.parse(text) as unknown;
    const parsed = CimdMetadataSchema.safeParse(json);
    if (!parsed.success || parsed.data.client_id !== clientIdUrl) {
      return null;
    }
    if (!parsed.data.redirect_uris.every((uri) => isAllowedRedirectUri(uri))) {
      return null;
    }

    const clientName = parsed.data.client_name || new URL(clientIdUrl).hostname;

    await db
      .insert(mcpOauthClients)
      .values({
        clientId: clientIdUrl,
        clientSecretHash: null,
        clientName,
        redirectUris: parsed.data.redirect_uris,
        grantTypes: ['authorization_code', 'refresh_token'],
        tokenEndpointAuthMethod: 'none',
        isMetadataClient: true,
      })
      .onConflictDoUpdate({
        target: mcpOauthClients.clientId,
        set: {
          clientName,
          redirectUris: parsed.data.redirect_uris,
          updatedAt: new Date(),
        },
      });

    return {
      clientId: clientIdUrl,
      clientSecretHash: null,
      clientName,
      redirectUris: parsed.data.redirect_uris,
      grantTypes: ['authorization_code', 'refresh_token'],
      tokenEndpointAuthMethod: 'none',
      isMetadataClient: true,
    };
  } catch {
    return null;
  }
}

function normalizeResourceUri(uri?: string | null): string | null {
  if (!uri || !uri.trim()) return null;
  try {
    const parsed = new URL(uri.trim());
    const pathname = parsed.pathname.replace(/\/+$/, '') || '';
    const origin =
      parsed.origin === 'https://www.samadrian.pro'
        ? 'https://samadrian.pro'
        : parsed.origin;
    return `${origin}${pathname}`;
  } catch {
    return uri.trim();
  }
}

export async function getOAuthClient(
  clientId: string,
  requiredRedirectUri?: string
): Promise<McpOAuthClientRecord | null> {
  if (!clientId || !isDatabaseReady()) {
    return null;
  }

  const rows = await db
    .select()
    .from(mcpOauthClients)
    .where(eq(mcpOauthClients.clientId, clientId))
    .limit(1);

  if (rows.length > 0) {
    const row = rows[0];
    const cached: McpOAuthClientRecord = {
      clientId: row.clientId,
      clientSecretHash: row.clientSecretHash,
      clientName: row.clientName,
      redirectUris: Array.isArray(row.redirectUris) ? row.redirectUris : [],
      grantTypes: Array.isArray(row.grantTypes)
        ? row.grantTypes
        : ['authorization_code', 'refresh_token'],
      tokenEndpointAuthMethod: row.tokenEndpointAuthMethod,
      isMetadataClient: row.isMetadataClient,
    };

    if (
      cached.isMetadataClient &&
      requiredRedirectUri &&
      !matchesRegisteredRedirectUri(requiredRedirectUri, cached.redirectUris)
    ) {
      return (await resolveCimdClient(clientId)) ?? cached;
    }

    return cached;
  }

  if (clientId.startsWith('https://')) {
    return resolveCimdClient(clientId);
  }

  return null;
}

export async function issueAuthorizationCode(params: {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scope?: string | null;
  resource?: string | null;
}): Promise<string> {
  const rawCode = randomToken('mcp_code_');
  const codeHash = sha256Hex(rawCode);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + MCP_AUTH_CODE_TTL_MS);

  await db.delete(mcpOauthCodes).where(lt(mcpOauthCodes.expiresAt, now));

  await db.insert(mcpOauthCodes).values({
    codeHash,
    clientId: params.clientId,
    redirectUri: params.redirectUri,
    codeChallenge: params.codeChallenge,
    codeChallengeMethod: 'S256',
    scope: normalizeRequestedScope(params.scope),
    resource: normalizeResourceUri(params.resource),
    expiresAt,
  });

  return rawCode;
}

function verifyClientSecret(
  client: McpOAuthClientRecord,
  providedSecret: string | undefined | null
): boolean {
  if (client.tokenEndpointAuthMethod === 'none') {
    return true;
  }
  if (!client.clientSecretHash || !providedSecret) {
    return false;
  }
  return constantTimeTokenEqual(sha256Hex(providedSecret), client.clientSecretHash);
}

export async function exchangeAuthorizationCode(params: {
  code: string;
  clientId: string;
  clientSecret?: string | null;
  redirectUri: string;
  codeVerifier: string;
  resource?: string | null;
}): Promise<
  | {
      ok: true;
      data: {
        access_token: string;
        token_type: 'Bearer';
        expires_in: number;
        refresh_token: string;
        scope: string;
      };
    }
  | { ok: false; error: string; errorDescription: string; status: number }
> {
  if (!isDatabaseReady()) {
    return {
      ok: false,
      error: 'server_error',
      errorDescription: 'Database unavailable for token exchange.',
      status: 503,
    };
  }

  const client = await getOAuthClient(params.clientId);
  if (!client) {
    return {
      ok: false,
      error: 'invalid_client',
      errorDescription: 'Unknown OAuth client.',
      status: 401,
    };
  }

  if (!verifyClientSecret(client, params.clientSecret)) {
    return {
      ok: false,
      error: 'invalid_client',
      errorDescription: 'Client authentication failed.',
      status: 401,
    };
  }

  const codeHash = sha256Hex(params.code);
  const now = new Date();

  const consumed = await db
    .update(mcpOauthCodes)
    .set({ consumedAt: now })
    .where(
      and(
        eq(mcpOauthCodes.codeHash, codeHash),
        isNull(mcpOauthCodes.consumedAt),
        gt(mcpOauthCodes.expiresAt, now)
      )
    )
    .returning();

  if (consumed.length === 0) {
    return {
      ok: false,
      error: 'invalid_grant',
      errorDescription: 'Authorization code is invalid, expired, or already used.',
      status: 400,
    };
  }

  const record = consumed[0];
  if (
    !constantTimeTokenEqual(record.clientId, params.clientId) ||
    !constantTimeTokenEqual(record.redirectUri, params.redirectUri)
  ) {
    return {
      ok: false,
      error: 'invalid_grant',
      errorDescription: 'Authorization code client or redirect_uri mismatch.',
      status: 400,
    };
  }

  if (!verifyPkceS256(params.codeVerifier, record.codeChallenge)) {
    return {
      ok: false,
      error: 'invalid_grant',
      errorDescription: 'PKCE code_verifier verification failed.',
      status: 400,
    };
  }

  const normalizedRecordResource = normalizeResourceUri(record.resource);
  const normalizedRequestedResource = normalizeResourceUri(params.resource);
  if (
    normalizedRecordResource &&
    normalizedRequestedResource &&
    normalizedRecordResource !== normalizedRequestedResource
  ) {
    return {
      ok: false,
      error: 'invalid_target',
      errorDescription: 'Requested resource indicator does not match authorization grant.',
      status: 400,
    };
  }

  const accessToken = randomToken('mcp_at_');
  const refreshToken = randomToken('mcp_rt_');
  const expiresAt = new Date(now.getTime() + MCP_ACCESS_TOKEN_TTL_SECONDS * 1000);
  const refreshExpiresAt = new Date(now.getTime() + MCP_REFRESH_TOKEN_TTL_SECONDS * 1000);

  await db.insert(mcpOauthTokens).values({
    clientId: client.clientId,
    clientName: client.clientName,
    accessTokenHash: sha256Hex(accessToken),
    refreshTokenHash: sha256Hex(refreshToken),
    scope: record.scope,
    resource: normalizedRequestedResource ?? normalizedRecordResource ?? null,
    expiresAt,
    refreshExpiresAt,
  });

  return {
    ok: true,
    data: {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: MCP_ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: refreshToken,
      scope: record.scope,
    },
  };
}

export async function exchangeRefreshToken(params: {
  refreshToken: string;
  clientId?: string | null;
  clientSecret?: string | null;
}): Promise<
  | {
      ok: true;
      data: {
        access_token: string;
        token_type: 'Bearer';
        expires_in: number;
        refresh_token: string;
        scope: string;
      };
    }
  | { ok: false; error: string; errorDescription: string; status: number }
> {
  if (!isDatabaseReady()) {
    return {
      ok: false,
      error: 'server_error',
      errorDescription: 'Database unavailable.',
      status: 503,
    };
  }

  const refreshHash = sha256Hex(params.refreshToken);
  const now = new Date();

  const existingRows = await db
    .select()
    .from(mcpOauthTokens)
    .where(
      and(
        eq(mcpOauthTokens.refreshTokenHash, refreshHash),
        isNull(mcpOauthTokens.revokedAt),
        gt(mcpOauthTokens.refreshExpiresAt, now)
      )
    )
    .limit(1);

  if (existingRows.length === 0) {
    return {
      ok: false,
      error: 'invalid_grant',
      errorDescription: 'Refresh token is invalid, expired, or revoked.',
      status: 400,
    };
  }

  const tokenRow = existingRows[0];
  if (params.clientId && !constantTimeTokenEqual(tokenRow.clientId, params.clientId)) {
    return {
      ok: false,
      error: 'invalid_grant',
      errorDescription: 'Refresh token does not belong to this client.',
      status: 400,
    };
  }

  const client = await getOAuthClient(tokenRow.clientId);
  if (client && !verifyClientSecret(client, params.clientSecret)) {
    return {
      ok: false,
      error: 'invalid_client',
      errorDescription: 'Client authentication failed.',
      status: 401,
    };
  }

  const newAccessToken = randomToken('mcp_at_');
  const newRefreshToken = randomToken('mcp_rt_');
  const newExpiresAt = new Date(now.getTime() + MCP_ACCESS_TOKEN_TTL_SECONDS * 1000);
  const newRefreshExpiresAt = new Date(now.getTime() + MCP_REFRESH_TOKEN_TTL_SECONDS * 1000);

  const updated = await db
    .update(mcpOauthTokens)
    .set({
      accessTokenHash: sha256Hex(newAccessToken),
      refreshTokenHash: sha256Hex(newRefreshToken),
      expiresAt: newExpiresAt,
      refreshExpiresAt: newRefreshExpiresAt,
      lastUsedAt: now,
    })
    .where(
      and(
        eq(mcpOauthTokens.id, tokenRow.id),
        eq(mcpOauthTokens.refreshTokenHash, refreshHash),
        isNull(mcpOauthTokens.revokedAt)
      )
    )
    .returning();

  if (updated.length === 0) {
    return {
      ok: false,
      error: 'invalid_grant',
      errorDescription: 'Refresh token was already rotated or revoked.',
      status: 400,
    };
  }

  return {
    ok: true,
    data: {
      access_token: newAccessToken,
      token_type: 'Bearer',
      expires_in: MCP_ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: newRefreshToken,
      scope: tokenRow.scope,
    },
  };
}

export async function revokeOAuthToken(token: string): Promise<void> {
  if (!token || !isDatabaseReady()) return;
  const hash = sha256Hex(token);
  await db
    .update(mcpOauthTokens)
    .set({ revokedAt: new Date() })
    .where(
      or(
        eq(mcpOauthTokens.accessTokenHash, hash),
        eq(mcpOauthTokens.refreshTokenHash, hash)
      )
    );
}

/**
 * Authorize an incoming `/mcp` or `/api/mcp` HTTP request using EITHER:
 * 1) Static `Authorization: Bearer <MCP_API_KEY>`, OR
 * 2) OAuth 2.1 `Authorization: Bearer mcp_at_...` stored in Postgres `mcp_oauth_tokens`.
 */
export async function authorizeMcpRequest(
  request: Request
): Promise<McpAuthContext | null> {
  if (validateBearerSecret(request, process.env.MCP_API_KEY)) {
    return {
      method: 'api_key',
      scope: MCP_OAUTH_SCOPE,
    };
  }

  const authHeader = request.headers.get('authorization');
  if (!authHeader || !/^Bearer\s+/i.test(authHeader)) {
    return null;
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token || !token.startsWith('mcp_at_') || !isDatabaseReady()) {
    return null;
  }

  const tokenHash = sha256Hex(token);
  const now = new Date();

  try {
    const rows = await db
      .select()
      .from(mcpOauthTokens)
      .where(
        and(
          eq(mcpOauthTokens.accessTokenHash, tokenHash),
          isNull(mcpOauthTokens.revokedAt),
          gt(mcpOauthTokens.expiresAt, now)
        )
      )
      .limit(1);

    if (rows.length === 0) {
      return null;
    }

    const row = rows[0];
    void db
      .update(mcpOauthTokens)
      .set({ lastUsedAt: now })
      .where(eq(mcpOauthTokens.id, row.id))
      .catch(() => undefined);

    return {
      method: 'oauth',
      scope: row.scope,
      clientId: row.clientId,
      clientName: row.clientName,
      tokenId: row.id,
    };
  } catch (error) {
    console.error('OAuth MCP token lookup error:', error);
    return null;
  }
}

export async function listMcpConnectors(): Promise<McpConnectorSummary[]> {
  if (!isDatabaseReady()) return [];

  const now = Date.now();
  const rows = await db
    .select({
      id: mcpOauthTokens.id,
      clientId: mcpOauthTokens.clientId,
      clientName: mcpOauthTokens.clientName,
      scope: mcpOauthTokens.scope,
      resource: mcpOauthTokens.resource,
      expiresAt: mcpOauthTokens.expiresAt,
      refreshExpiresAt: mcpOauthTokens.refreshExpiresAt,
      lastUsedAt: mcpOauthTokens.lastUsedAt,
      revokedAt: mcpOauthTokens.revokedAt,
      createdAt: mcpOauthTokens.createdAt,
    })
    .from(mcpOauthTokens)
    .orderBy(desc(mcpOauthTokens.createdAt))
    .limit(50);

  return rows.map((row) => ({
    id: row.id,
    clientId: row.clientId,
    clientName: row.clientName,
    scope: row.scope,
    resource: row.resource,
    expiresAt: row.expiresAt.toISOString(),
    refreshExpiresAt: row.refreshExpiresAt.toISOString(),
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    active: row.revokedAt === null && row.refreshExpiresAt.getTime() > now,
  }));
}

export async function revokeMcpConnectorById(id: string): Promise<boolean> {
  if (!isDatabaseReady()) return false;
  const updated = await db
    .update(mcpOauthTokens)
    .set({ revokedAt: new Date() })
    .where(eq(mcpOauthTokens.id, id))
    .returning({ id: mcpOauthTokens.id });
  return updated.length > 0;
}
