import { z } from 'zod';
import { isDatabaseReady } from '@/lib/db';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export const EXTERNAL_READ_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

export const CREATE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
} as const;

export const EXTERNAL_CREATE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
} as const;

export const UPDATE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export const EXTERNAL_UPDATE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

export const DELETE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export const EXTERNAL_DELETE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: true,
} as const;

export const PaginationInputShape = {
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(50)
    .describe('Maximum number of records to return (1-100, default: 50)'),
  offset: z
    .number()
    .int()
    .min(0)
    .default(0)
    .describe('Number of records to skip for pagination (default: 0)'),
};

export const IdOrSlugInputSchema = z.object({
  id: z.uuid('Valid UUID is required').optional().describe('Record UUID'),
  slug: z.string().trim().min(1).optional().describe('Record URL slug'),
});

export const ConfirmDeleteInputSchema = z.object({
  id: z.uuid('Valid UUID is required').describe('UUID of the record to permanently delete'),
  confirm: z
    .literal(true)
    .describe('Safety guard: must be explicitly set to true to confirm deletion'),
});

/**
 * Recursively convert Date instances and non-plain values into JSON-safe structures
 * so both text content and structuredContent match identically.
 */
export function toJsonSafe<T>(value: T): unknown {
  if (value === null || value === undefined) {
    return value ?? null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => toJsonSafe(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = toJsonSafe(v);
      }
    }
    return out;
  }
  return value;
}

export function toolSuccess(payload: Record<string, unknown>): CallToolResult {
  const safe = toJsonSafe(payload) as Record<string, unknown>;
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(safe, null, 2),
      },
    ],
    structuredContent: safe,
  };
}

export function toolError(message: string): CallToolResult {
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: message,
      },
    ],
  };
}

export function ensureDatabaseReady(): CallToolResult | null {
  if (!isDatabaseReady()) {
    return toolError(
      'Database is not configured. Ensure DATABASE_URL is set in the environment before calling CMS write or database tools.'
    );
  }
  return null;
}

export function paginateItems<T>(
  items: T[],
  limit = 50,
  offset = 0
): {
  items: T[];
  total: number;
  count: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset: number | null;
} {
  const sliced = items.slice(offset, offset + limit);
  const hasMore = offset + sliced.length < items.length;
  return {
    items: sliced,
    total: items.length,
    count: sliced.length,
    offset,
    limit,
    hasMore,
    nextOffset: hasMore ? offset + sliced.length : null,
  };
}

type PatchShape<T extends z.ZodRawShape> = {
  [K in keyof T]: z.ZodOptional<z.ZodType<z.infer<T[K]>>>;
};

/**
 * Derive a partial-update ZodObject from a contract input schema while stripping
 * `.default(...)` wrappers so omitted fields stay `undefined` and never overwrite
 * existing database columns during partial updates.
 */
export function createPatchSchema<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>
): z.ZodObject<PatchShape<T>> {
  const patchShape: Record<string, z.ZodTypeAny> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    let current = field as z.ZodTypeAny;
    while (current instanceof z.ZodDefault) {
      current = current.def.innerType as z.ZodTypeAny;
    }
    patchShape[key] = current instanceof z.ZodOptional ? current : current.optional();
  }
  return z.object(patchShape) as unknown as z.ZodObject<PatchShape<T>>;
}

/**
 * Pick only defined fields from a validated partial-update payload, returning an
 * actionable error result if no updatable fields were supplied.
 */
export function pickDefinedPatchFields<T extends Record<string, unknown>>(
  input: T
): { ok: true; data: Partial<T> } | { ok: false; error: CallToolResult } {
  const patch: Partial<T> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      (patch as Record<string, unknown>)[key] = value;
    }
  }

  if (Object.keys(patch).length === 0) {
    return {
      ok: false,
      error: toolError('At least one updatable field must be provided.'),
    };
  }

  return { ok: true, data: patch };
}

export function formatToolCatchError(action: string, error: unknown): CallToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return toolError(`Failed to ${action}: ${message}`);
}
