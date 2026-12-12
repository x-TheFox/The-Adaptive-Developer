import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { validateSession } from '@/lib/auth/admin';

const UuidSchema = z.uuid('Invalid ID format');

export async function requireAdminSession(): Promise<
  { ok: true; sessionId: string } | { ok: false; response: NextResponse }
> {
  const cookieStore = await cookies();
  const session = await validateSession(cookieStore);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      ),
    };
  }
  return { ok: true, sessionId: session.id };
}

export async function parseJsonBody(
  request: Request
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: 'Request body must be a JSON object' },
          { status: 400 }
        ),
      };
    }
    return { ok: true, body: body as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Invalid JSON body' },
        { status: 400 }
      ),
    };
  }
}

export function validationErrorResponse(error: z.ZodError): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: error.issues[0]?.message || 'Validation failed',
      issues: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    },
    { status: 400 }
  );
}

export function parseUuid(value: unknown, label = 'ID'):
  | { ok: true; id: string }
  | { ok: false; response: NextResponse } {
  const parsed = UuidSchema.safeParse(value);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: `Valid ${label} is required` },
        { status: 400 }
      ),
    };
  }
  return { ok: true, id: parsed.data };
}

/**
 * Validate partial update fields against a Zod schema while stripping
 * default-filled properties that were omitted from the incoming JSON payload.
 */
export function parsePartialUpdate<T extends Record<string, unknown>>(
  partialSchema: z.ZodType<Partial<T>>,
  rawRest: Record<string, unknown>
):
  | { ok: true; data: Partial<T> }
  | { ok: false; response: NextResponse } {
  const parsed = partialSchema.safeParse(rawRest);
  if (!parsed.success) {
    return { ok: false, response: validationErrorResponse(parsed.error) };
  }

  const updateFields: Partial<T> = {};
  for (const key of Object.keys(rawRest)) {
    if (
      rawRest[key] !== undefined &&
      Object.prototype.hasOwnProperty.call(parsed.data, key)
    ) {
      const typedKey = key as keyof T;
      updateFields[typedKey] = parsed.data[typedKey];
    }
  }

  if (Object.keys(updateFields).length === 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'At least one updatable field is required' },
        { status: 400 }
      ),
    };
  }

  return { ok: true, data: updateFields };
}
