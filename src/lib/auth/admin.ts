import { db, isDatabaseReady } from '@/lib/db';
import { adminSessions } from '@/lib/db/schema';
import { and, eq, lt } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { constantTimeTokenEqual } from './api-key';

export const ADMIN_COOKIE_NAME = 'admin_session';
const SESSION_DURATION = 60 * 60 * 1000; // 1 hour in milliseconds

export interface VerifiedAdminSessionToken {
  sessionId: string;
  expiresAtMs: number;
}

function getAdminSecret(): string | null {
  const secret = process.env.ADMIN_SECRET;
  return secret && secret.length > 0 ? secret : null;
}

/**
 * Hash a token for secure storage in the database.
 */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Sign an admin session token in `${sessionId}.${expiresAtMs}.${hmacHex}` format.
 */
export function signSessionToken(
  sessionId: string,
  expiresAtMs: number,
  secretOverride?: string
): string {
  const secret = secretOverride ?? getAdminSecret();
  if (!secret) {
    throw new Error('ADMIN_SECRET is not configured');
  }

  const payload = `${sessionId}.${expiresAtMs}`;
  const hmacHex = createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${hmacHex}`;
}

/**
 * Verify an HMAC-SHA256 signed admin session token without hitting the database.
 * Fails closed if ADMIN_SECRET is missing, format is invalid, signature fails,
 * or the token is expired.
 */
export function verifySessionToken(
  token: string | undefined | null,
  secretOverride?: string
): VerifiedAdminSessionToken | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const secret = secretOverride ?? getAdminSecret();
  if (!secret) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [sessionId, expiresAtRaw, hmacHex] = parts;
  if (!sessionId || !/^[a-zA-Z0-9_-]{8,128}$/.test(sessionId)) {
    return null;
  }

  if (!/^\d+$/.test(expiresAtRaw)) {
    return null;
  }

  const expiresAtMs = Number(expiresAtRaw);
  if (!Number.isSafeInteger(expiresAtMs) || expiresAtMs <= Date.now()) {
    return null;
  }

  if (!/^[0-9a-f]{64}$/i.test(hmacHex)) {
    return null;
  }

  const expectedHex = createHmac('sha256', secret)
    .update(`${sessionId}.${expiresAtRaw}`)
    .digest('hex');

  const actualBuf = Buffer.from(hmacHex, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');

  if (actualBuf.length !== 32 || expectedBuf.length !== 32) {
    return null;
  }

  if (!timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }

  return { sessionId, expiresAtMs };
}

/**
 * Validate admin credentials using constant-time comparison and persist a revocable session.
 */
export async function login(
  username: string,
  password: string
): Promise<{ success: boolean; error?: string }> {
  const adminUsername = process.env.ADMIN_USERNAME;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminSecret = getAdminSecret();

  if (!adminUsername || !adminPassword || !adminSecret) {
    console.error('ADMIN_USERNAME, ADMIN_PASSWORD, or ADMIN_SECRET not configured');
    return { success: false, error: 'Admin access not configured' };
  }

  const usernameMatches = constantTimeTokenEqual(username, adminUsername);
  const passwordMatches = constantTimeTokenEqual(password, adminPassword);

  if (!usernameMatches || !passwordMatches) {
    return { success: false, error: 'Invalid username or password' };
  }

  if (!isDatabaseReady()) {
    console.error('Database not configured for admin sessions');
    return { success: false, error: 'Admin session storage is unavailable' };
  }

  const sessionId = randomUUID();
  const expiresAtMs = Date.now() + SESSION_DURATION;
  const expiresAt = new Date(expiresAtMs);
  const signedToken = signSessionToken(sessionId, expiresAtMs, adminSecret);
  const hashedToken = hashToken(signedToken);

  try {
    await db
      .delete(adminSessions)
      .where(lt(adminSessions.expiresAt, new Date()));

    await db.insert(adminSessions).values({
      id: sessionId,
      token: hashedToken,
      expiresAt,
    });
  } catch (error) {
    console.error('Error creating session in DB:', error);
    return { success: false, error: 'Failed to create admin session' };
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, signedToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });

  return { success: true };
}

/**
 * Validate session from cookies.
 * FAILS CLOSED: requires valid HMAC signature, unexpired timestamp, and active DB row.
 */
export async function validateSession(
  cookieStore?: Awaited<ReturnType<typeof cookies>>
): Promise<{ id: string; valid: boolean } | null> {
  const store = cookieStore ?? (await cookies());
  const token = store.get(ADMIN_COOKIE_NAME)?.value;

  const verified = verifySessionToken(token);
  if (!verified || !token) {
    return null;
  }

  if (!isDatabaseReady()) {
    return null;
  }

  const hashedToken = hashToken(token);

  try {
    const result = await db
      .select()
      .from(adminSessions)
      .where(
        and(
          eq(adminSessions.id, verified.sessionId),
          eq(adminSessions.token, hashedToken)
        )
      )
      .limit(1);

    if (result.length === 0) {
      return null;
    }

    const session = result[0];

    if (new Date(session.expiresAt) <= new Date()) {
      await db.delete(adminSessions).where(eq(adminSessions.id, session.id));
      return null;
    }

    return { id: session.id, valid: true };
  } catch (error) {
    console.error('Error validating session:', error);
    return null;
  }
}

/**
 * Check if user is authenticated (for use in server components).
 */
export async function isAuthenticated(): Promise<boolean> {
  const session = await validateSession();
  return session !== null && session.valid;
}

/**
 * Logout - revoke session in DB and clear cookie.
 */
export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;

  if (token && isDatabaseReady()) {
    try {
      const hashedToken = hashToken(token);
      await db
        .delete(adminSessions)
        .where(eq(adminSessions.token, hashedToken));
    } catch (error) {
      console.error('Error deleting session from DB:', error);
    }
  }

  cookieStore.delete(ADMIN_COOKIE_NAME);
}

/**
 * Server helper - returns redirect URL if not authenticated.
 */
export async function requireAuth(): Promise<string | null> {
  const isAuth = await isAuthenticated();
  if (!isAuth) {
    return '/admin/login';
  }
  return null;
}
