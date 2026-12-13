import { createHash } from 'crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { mcpOauthClients, mcpOauthCodes, mcpOauthTokens } from '@/lib/db/schema';

describe('MCP OAuth 2.1 Discovery, PKCE & Connector Flow', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
    vi.doUnmock('@/lib/db');
  });

  async function setupInMemoryOAuthDb() {
    const schema = await import('@/lib/db/schema');
    type ClientRow = typeof mcpOauthClients.$inferSelect;
    type CodeRow = typeof mcpOauthCodes.$inferSelect;
    type TokenRow = typeof mcpOauthTokens.$inferSelect;

    const clients: ClientRow[] = [];
    const codes: CodeRow[] = [];
    const tokens: TokenRow[] = [];

    const mockDb = {
      insert: vi.fn((table: unknown) => ({
        values: vi.fn((vals: Record<string, unknown>) => {
          const now = new Date();
          if (table === schema.mcpOauthClients) {
            const row = {
              id: `cli-uuid-${clients.length + 1}`,
              createdAt: now,
              updatedAt: now,
              ...vals,
            } as ClientRow;
            clients.push(row);
            return {
              onConflictDoUpdate: vi.fn(async () => undefined),
            };
          }
          if (table === schema.mcpOauthCodes) {
            const row = {
              id: `code-uuid-${codes.length + 1}`,
              consumedAt: null,
              createdAt: now,
              ...vals,
            } as CodeRow;
            codes.push(row);
          }
          if (table === schema.mcpOauthTokens) {
            const row = {
              id: `tok-uuid-${tokens.length + 1}`,
              lastUsedAt: null,
              revokedAt: null,
              createdAt: now,
              ...vals,
            } as TokenRow;
            tokens.push(row);
          }
          return Promise.resolve();
        }),
      })),
      select: vi.fn(() => ({
        from: vi.fn((table: unknown) => ({
          where: vi.fn(() => ({
            limit: vi.fn(async () => {
              if (table === schema.mcpOauthClients) {
                return clients.slice(-1);
              }
              if (table === schema.mcpOauthTokens) {
                const now = new Date();
                return tokens.filter(
                  (t) => t.revokedAt === null && t.refreshExpiresAt > now
                );
              }
              return [];
            }),
          })),
          orderBy: vi.fn(() => ({
            limit: vi.fn(async () => tokens.slice()),
          })),
        })),
      })),
      delete: vi.fn(() => ({
        where: vi.fn(async () => []),
      })),
      update: vi.fn((table: unknown) => ({
        set: vi.fn((updates: Record<string, unknown>) => ({
          where: vi.fn(() => {
            let cached: Promise<unknown[]> | null = null;
            const execute = async () => {
              if (table === schema.mcpOauthCodes) {
                const now = new Date();
                const valid = codes.find(
                  (c) => c.consumedAt === null && c.expiresAt > now
                );
                if (!valid) return [];
                valid.consumedAt = updates.consumedAt as Date;
                return [valid];
              }
              if (table === schema.mcpOauthTokens) {
                const target = tokens.find((t) => t.revokedAt === null);
                if (!target) return [];
                Object.assign(target, updates);
                return [target];
              }
              return [];
            };
            const runOnce = () => {
              cached ??= execute();
              return cached;
            };
            return {
              returning: () => runOnce(),
              then: (
                onFulfilled?: (val: unknown[]) => unknown,
                onRejected?: (err: unknown) => unknown
              ) => runOnce().then(onFulfilled, onRejected),
              catch: (fn: (err: unknown) => unknown) => runOnce().catch(fn),
            };
          }),
        })),
      })),
    };

    vi.doMock('@/lib/db', () => ({
      db: mockDb,
      isDatabaseReady: () => true,
    }));

    return { clients, codes, tokens };
  }

  it('validates PKCE S256 challenges and redirect URIs strictly', async () => {
    const {
      verifyPkceS256,
      isAllowedRedirectUri,
      matchesRegisteredRedirectUri,
      resolveMcpOrigin,
    } = await import('./oauth');

    const verifier = 'a_very_secure_pkce_code_verifier_with_43_plus_chars_12345';
    const challenge = createHash('sha256').update(verifier, 'ascii').digest('base64url');

    expect(verifyPkceS256(verifier, challenge)).toBe(true);
    expect(verifyPkceS256(`${verifier}x`, challenge)).toBe(false);
    expect(verifyPkceS256('short', challenge)).toBe(false);

    expect(isAllowedRedirectUri('https://claude.ai/api/mcp/auth_callback')).toBe(true);
    expect(isAllowedRedirectUri('https://chatgpt.com/connector_platform_oauth_redirect')).toBe(true);
    expect(isAllowedRedirectUri('http://127.0.0.1:54321/callback')).toBe(true);
    expect(isAllowedRedirectUri('cursor://anysphere.cursor-retrieval/oauth')).toBe(true);
    expect(isAllowedRedirectUri('javascript:alert(1)')).toBe(false);
    expect(isAllowedRedirectUri('http://evil.example.com/callback')).toBe(false);

    expect(
      matchesRegisteredRedirectUri('http://127.0.0.1:51234/cb', ['http://127.0.0.1/cb'])
    ).toBe(true);
    expect(
      matchesRegisteredRedirectUri('https://evil.example.com/cb', [
        'https://claude.ai/api/mcp/auth_callback',
      ])
    ).toBe(false);

    const origin = resolveMcpOrigin(
      new Request('https://internal/mcp', {
        headers: {
          'x-forwarded-host': 'samadrian.pro',
          'x-forwarded-proto': 'https',
        },
      })
    );
    expect(origin).toBe('https://samadrian.pro');
  });

  it('serves RFC 9728, RFC 8414, and OIDC discovery documents for samadrian.pro/mcp', async () => {
    const protectedRes = await (
      await import('@/app/.well-known/oauth-protected-resource/mcp/route')
    ).GET(new Request('https://samadrian.pro/.well-known/oauth-protected-resource/mcp'));

    expect(protectedRes.status).toBe(200);
    const prJson = (await protectedRes.json()) as {
      resource: string;
      authorization_servers: string[];
      bearer_methods_supported: string[];
    };
    expect(prJson.resource).toBe('https://samadrian.pro/mcp');
    expect(prJson.authorization_servers).toEqual(['https://samadrian.pro']);
    expect(prJson.bearer_methods_supported).toEqual(['header']);

    const asRes = await (
      await import('@/app/.well-known/oauth-authorization-server/route')
    ).GET(new Request('https://samadrian.pro/.well-known/oauth-authorization-server'));

    expect(asRes.status).toBe(200);
    const asJson = (await asRes.json()) as {
      issuer: string;
      authorization_endpoint: string;
      token_endpoint: string;
      registration_endpoint: string;
      code_challenge_methods_supported: string[];
      client_id_metadata_document_supported: boolean;
    };
    expect(asJson.issuer).toBe('https://samadrian.pro');
    expect(asJson.authorization_endpoint).toBe('https://samadrian.pro/oauth/authorize');
    expect(asJson.token_endpoint).toBe('https://samadrian.pro/api/oauth/token');
    expect(asJson.registration_endpoint).toBe('https://samadrian.pro/api/oauth/register');
    expect(asJson.code_challenge_methods_supported).toEqual(['S256']);
    expect(asJson.client_id_metadata_document_supported).toBe(true);
  });

  it('completes DCR, single-use PKCE token exchange, refresh rotation, bearer auth, and revocation', async () => {
    await setupInMemoryOAuthDb();

    const { POST: registerPost } = await import('@/app/api/oauth/register/route');
    const regResponse = await registerPost(
      new Request('https://samadrian.pro/api/oauth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: 'Claude Custom Connector',
          redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
          token_endpoint_auth_method: 'none',
        }),
      })
    );
    expect(regResponse.status).toBe(201);
    const regJson = (await regResponse.json()) as {
      client_id: string;
      client_name: string;
    };
    expect(regJson.client_id).toMatch(/^mcp_cli_/);
    expect(regJson.client_name).toBe('Claude Custom Connector');

    const { issueAuthorizationCode, authorizeMcpRequest } = await import('./oauth');
    const verifier = 'claude_connector_pkce_verifier_string_over_43_chars_ok';
    const challenge = createHash('sha256').update(verifier, 'ascii').digest('base64url');

    const code = await issueAuthorizationCode({
      clientId: regJson.client_id,
      redirectUri: 'https://claude.ai/api/mcp/auth_callback',
      codeChallenge: challenge,
      scope: 'portfolio:admin',
      resource: 'https://samadrian.pro/mcp',
    });

    const { POST: tokenPost } = await import('@/app/api/oauth/token/route');
    const tokenRes = await tokenPost(
      new Request('https://samadrian.pro/api/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: regJson.client_id,
          code,
          redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
          code_verifier: verifier,
          resource: 'https://samadrian.pro/mcp',
        }).toString(),
      })
    );
    expect(tokenRes.status).toBe(200);
    const tokenJson = (await tokenRes.json()) as {
      access_token: string;
      refresh_token: string;
      token_type: string;
      expires_in: number;
    };
    expect(tokenJson.access_token).toMatch(/^mcp_at_/);
    expect(tokenJson.refresh_token).toMatch(/^mcp_rt_/);
    expect(tokenJson.token_type).toBe('Bearer');

    // Second code replay MUST fail
    const replayRes = await tokenPost(
      new Request('https://samadrian.pro/api/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: regJson.client_id,
          code,
          redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
          code_verifier: verifier,
        }).toString(),
      })
    );
    expect(replayRes.status).toBe(400);

    // OAuth Bearer token authorizes `/mcp` requests
    const authCtx = await authorizeMcpRequest(
      new Request('https://samadrian.pro/mcp', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      })
    );
    expect(authCtx?.method).toBe('oauth');
    expect(authCtx?.clientName).toBe('Claude Custom Connector');

    // Refresh token rotation succeeds
    const refreshRes = await tokenPost(
      new Request('https://samadrian.pro/api/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: regJson.client_id,
          refresh_token: tokenJson.refresh_token,
        }).toString(),
      })
    );
    expect(refreshRes.status).toBe(200);
    const refreshed = (await refreshRes.json()) as { access_token: string };
    expect(refreshed.access_token).toMatch(/^mcp_at_/);
    expect(refreshed.access_token).not.toBe(tokenJson.access_token);

    // Revocation invalidates the token immediately
    const { POST: revokePost } = await import('@/app/api/oauth/revoke/route');
    const revokeRes = await revokePost(
      new Request('https://samadrian.pro/api/oauth/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: refreshed.access_token }).toString(),
      })
    );
    expect(revokeRes.status).toBe(200);

    const postRevokeCtx = await authorizeMcpRequest(
      new Request('https://samadrian.pro/mcp', {
        headers: { Authorization: `Bearer ${refreshed.access_token}` },
      })
    );
    expect(postRevokeCtx).toBeNull();
  });

  it('accepts long (>512 char) OAuth state tokens and www/apex resources in /api/oauth/authorize', async () => {
    const dbState = await setupInMemoryOAuthDb();
    vi.doMock('@/lib/auth/admin', () => ({
      validateSession: vi.fn(async () => ({ id: 'admin-sess-1', valid: true })),
      login: vi.fn(),
    }));

    const { POST: registerPost } = await import('@/app/api/oauth/register/route');
    const regRes = await registerPost(
      new Request('https://www.samadrian.pro/api/oauth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: 'Google',
          redirect_uris: ['https://oauth-redirect.googleusercontent.com/r/google'],
          token_endpoint_auth_method: 'none',
        }),
      })
    );
    expect(regRes.status).toBe(201);
    const regJson = (await regRes.json()) as { client_id: string };

    const verifier = 'google_connector_pkce_verifier_value_at_least_43_chars_long';
    const challenge = createHash('sha256').update(verifier, 'ascii').digest('base64url');
    const longState = 'gstate_' + 'x'.repeat(1500);

    const { POST: authorizePost } = await import('@/app/api/oauth/authorize/route');
    const authRes = await authorizePost(
      new Request('https://www.samadrian.pro/api/oauth/authorize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://www.samadrian.pro',
        },
        body: JSON.stringify({
          action: 'approve',
          clientId: regJson.client_id,
          redirectUri: 'https://oauth-redirect.googleusercontent.com/r/google',
          codeChallenge: challenge,
          codeChallengeMethod: 'S256',
          state: longState,
          scope: 'portfolio:admin',
          resource: 'https://www.samadrian.pro/mcp',
        }),
      })
    );

    expect(authRes.status).toBe(200);
    const authJson = (await authRes.json()) as { success: boolean; redirectUrl: string };
    expect(authJson.success).toBe(true);
    const redirUrl = new URL(authJson.redirectUrl);
    expect(redirUrl.searchParams.get('state')).toBe(longState);
    expect(redirUrl.searchParams.get('code')).toMatch(/^mcp_code_/);
    expect(dbState.codes[0]?.resource).toBe('https://samadrian.pro/mcp');
  });
});
