import { createHash, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';

/**
 * Compare two strings in constant time using SHA-256 digests so
 * variable-length inputs never leak length or trigger length errors.
 */
export function constantTimeTokenEqual(a: string, b: string): boolean {
  const digestA = createHash('sha256').update(a).digest();
  const digestB = createHash('sha256').update(b).digest();
  return timingSafeEqual(digestA, digestB);
}

/**
 * Validate an `Authorization: Bearer <token>` header against a secret using
 * SHA-256 + crypto.timingSafeEqual.
 */
export function validateBearerSecret(
  request: Request,
  secret: string | undefined | null
): boolean {
  if (!secret) {
    return false;
  }

  const authHeader = request.headers.get('authorization');
  if (!authHeader || !/^Bearer\s+/i.test(authHeader)) {
    return false;
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return false;
  }

  return constantTimeTokenEqual(token, secret);
}

export function validateApiKey(request: Request): boolean {
  const validKey = process.env.INTERNAL_API_KEY;

  if (!validKey) {
    console.warn('INTERNAL_API_KEY is not configured in environment variables');
    return false;
  }

  return validateBearerSecret(request, validKey);
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json(
    { error: 'Unauthorized: Invalid or missing API key' },
    { status: 401 }
  );
}
