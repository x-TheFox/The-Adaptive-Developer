import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  constantTimeTokenEqual,
  validateBearerSecret,
  validateApiKey,
} from './api-key';
import {
  signSessionToken,
  verifySessionToken,
  ADMIN_COOKIE_NAME,
} from './admin';

describe('api-key bearer auth', () => {
  const originalInternalKey = process.env.INTERNAL_API_KEY;

  afterEach(() => {
    if (originalInternalKey === undefined) {
      delete process.env.INTERNAL_API_KEY;
    } else {
      process.env.INTERNAL_API_KEY = originalInternalKey;
    }
  });

  it('compares arbitrary length strings in constant time', () => {
    expect(constantTimeTokenEqual('super-secret', 'super-secret')).toBe(true);
    expect(constantTimeTokenEqual('super-secret', 'short')).toBe(false);
    expect(constantTimeTokenEqual('super-secret', 'super-secrex')).toBe(false);
    expect(constantTimeTokenEqual('', '')).toBe(true);
  });

  it('validates Bearer secrets strictly and fails closed when unconfigured', () => {
    const reqWithToken = new Request('https://example.com', {
      headers: { authorization: 'Bearer test-secret-123' },
    });
    expect(validateBearerSecret(reqWithToken, 'test-secret-123')).toBe(true);
    expect(validateBearerSecret(reqWithToken, 'wrong-secret')).toBe(false);
    expect(validateBearerSecret(reqWithToken, undefined)).toBe(false);
    expect(validateBearerSecret(reqWithToken, '')).toBe(false);

    const basicAuthReq = new Request('https://example.com', {
      headers: { authorization: 'Basic dGVzdDp0ZXN0' },
    });
    expect(validateBearerSecret(basicAuthReq, 'dGVzdDp0ZXN0')).toBe(false);

    const emptyBearerReq = new Request('https://example.com', {
      headers: { authorization: 'Bearer   ' },
    });
    expect(validateBearerSecret(emptyBearerReq, '   ')).toBe(false);
  });

  it('delegates validateApiKey to INTERNAL_API_KEY', () => {
    process.env.INTERNAL_API_KEY = 'internal-key-xyz';
    const validReq = new Request('https://example.com', {
      headers: { authorization: 'Bearer internal-key-xyz' },
    });
    const invalidReq = new Request('https://example.com', {
      headers: { authorization: 'Bearer wrong' },
    });
    expect(validateApiKey(validReq)).toBe(true);
    expect(validateApiKey(invalidReq)).toBe(false);

    delete process.env.INTERNAL_API_KEY;
    expect(validateApiKey(validReq)).toBe(false);
  });
});

describe('admin HMAC session tokens', () => {
  const originalSecret = process.env.ADMIN_SECRET;

  beforeEach(() => {
    process.env.ADMIN_SECRET = 'unit-test-admin-secret-32-bytes-minimum';
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.ADMIN_SECRET;
    } else {
      process.env.ADMIN_SECRET = originalSecret;
    }
    vi.restoreAllMocks();
  });

  it('signs and verifies valid unexpired session tokens', () => {
    const sessionId = '11111111-2222-3333-4444-555555555555';
    const expiresAtMs = Date.now() + 60_000;
    const token = signSessionToken(sessionId, expiresAtMs);
    expect(token.split('.')).toHaveLength(3);

    const verified = verifySessionToken(token);
    expect(verified).toEqual({ sessionId, expiresAtMs });
  });

  it('rejects tampered, malformed, expired, or unconfigured tokens (fail closed)', () => {
    const sessionId = '11111111-2222-3333-4444-555555555555';
    const expiresAtMs = Date.now() + 60_000;
    const token = signSessionToken(sessionId, expiresAtMs);
    const [id, exp, sig] = token.split('.');

    // Tamper signature
    const badSig = (sig[0] === 'a' ? 'b' : 'a') + sig.slice(1);
    expect(verifySessionToken(`${id}.${exp}.${badSig}`)).toBeNull();

    // Tamper expiry
    expect(verifySessionToken(`${id}.${expiresAtMs + 1000}.${sig}`)).toBeNull();

    // Expired
    const expiredToken = signSessionToken(sessionId, Date.now() - 1000);
    expect(verifySessionToken(expiredToken)).toBeNull();

    // Arbitrary string
    expect(verifySessionToken('arbitrary-cookie-value')).toBeNull();
    expect(verifySessionToken(undefined)).toBeNull();

    // Missing ADMIN_SECRET fails closed
    delete process.env.ADMIN_SECRET;
    expect(verifySessionToken(token)).toBeNull();
  });

  it('fails closed in validateSession when DB is not ready or query fails', async () => {
    vi.resetModules();
    vi.doMock('@/lib/db', () => ({
      isDatabaseReady: () => false,
      db: {},
    }));

    const { validateSession, signSessionToken: signIsolated } = await import('./admin');
    process.env.ADMIN_SECRET = 'unit-test-admin-secret-32-bytes-minimum';
    const token = signIsolated('11111111-2222-3333-4444-555555555555', Date.now() + 60_000);

    const fakeCookies = {
      get: (name: string) => (name === ADMIN_COOKIE_NAME ? { value: token } : undefined),
    } as unknown as Parameters<typeof validateSession>[0];

    expect(await validateSession(fakeCookies)).toBeNull();
    vi.doUnmock('@/lib/db');
  });

  it('fails closed when DB query throws and enforces session revocation & DB expiry', async () => {
    vi.resetModules();
    const deleteWhereMock = vi.fn().mockResolvedValue(undefined);
    const deleteMock = vi.fn(() => ({ where: deleteWhereMock }));
    const limitMock = vi.fn();
    const deleteCookieMock = vi.fn();
    let currentToken = '';

    const fakeCookies = {
      get: (name: string) => (name === ADMIN_COOKIE_NAME ? { value: currentToken } : undefined),
      delete: deleteCookieMock,
    } as unknown as NonNullable<Parameters<typeof validateSession>[0]>;

    vi.doMock('next/headers', () => ({
      cookies: vi.fn().mockResolvedValue(fakeCookies),
    }));
    vi.doMock('@/lib/db', () => ({
      isDatabaseReady: () => true,
      db: {
        select: vi.fn(() => ({
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              limit: limitMock,
            })),
          })),
        })),
        delete: deleteMock,
      },
    }));

    const { validateSession, logout, signSessionToken: signIsolated } = await import('./admin');
    process.env.ADMIN_SECRET = 'unit-test-admin-secret-32-bytes-minimum';
    const sessionId = '11111111-2222-3333-4444-555555555555';
    currentToken = signIsolated(sessionId, Date.now() + 60_000);

    // 1. DB throws -> fail closed (null)
    limitMock.mockRejectedValueOnce(new Error('Neon connection error'));
    expect(await validateSession(fakeCookies)).toBeNull();

    // 2. Revoked session (row deleted from adminSessions) -> fail closed (null)
    limitMock.mockResolvedValueOnce([]);
    expect(await validateSession(fakeCookies)).toBeNull();

    // 3. DB row expired -> deletes row and returns null
    limitMock.mockResolvedValueOnce([
      { id: sessionId, expiresAt: new Date(Date.now() - 5_000) },
    ]);
    expect(await validateSession(fakeCookies)).toBeNull();
    expect(deleteMock).toHaveBeenCalledTimes(1);

    // 4. Valid active DB row -> returns { id, valid: true }
    limitMock.mockResolvedValueOnce([
      { id: sessionId, expiresAt: new Date(Date.now() + 60_000) },
    ]);
    expect(await validateSession(fakeCookies)).toEqual({ id: sessionId, valid: true });

    // 5. logout() revokes token in DB and deletes cookie
    await logout();
    expect(deleteMock).toHaveBeenCalledTimes(2);
    expect(deleteCookieMock).toHaveBeenCalledWith(ADMIN_COOKIE_NAME);

    vi.doUnmock('next/headers');
    vi.doUnmock('@/lib/db');
  });
});
