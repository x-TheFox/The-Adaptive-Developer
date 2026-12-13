import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { db, isDatabaseReady } from '@/lib/db';
import { syncLog } from '@/lib/db/schema';
import { createHmac } from 'crypto';
import { constantTimeTokenEqual, validateBearerSecret } from '@/lib/auth/api-key';

const DEFAULT_REVALIDATE_PATHS = [
  '/',
  '/now',
  '/projects',
  '/projects/[slug]',
  '/case-studies',
  '/case-studies/[slug]',
  '/architecture',
  '/architecture/[slug]',
];

// Verify Notion webhook signature in constant time
function verifyNotionSignature(
  body: string,
  signature: string | null,
  timestamp: string | null
): boolean {
  const secret = process.env.NOTION_WEBHOOK_SECRET;
  if (!secret || !signature || !timestamp) {
    return false;
  }

  const expectedSignature = `v0=${createHmac('sha256', secret)
    .update(`${timestamp}.${body}`)
    .digest('hex')}`;

  return constantTimeTokenEqual(signature, expectedSignature);
}

function applyRevalidatePaths(paths: string[]): string[] {
  const uniquePaths = Array.from(new Set(paths.filter((p) => typeof p === 'string' && p.startsWith('/'))));
  for (const path of uniquePaths) {
    if (path.includes('[')) {
      revalidatePath(path, 'page');
    } else {
      revalidatePath(path);
    }
  }
  return uniquePaths;
}

export async function POST(request: NextRequest) {
  try {
    const bodyText = await request.text();
    let payload: Record<string, unknown> = {};

    try {
      payload = bodyText ? JSON.parse(bodyText) : {};
    } catch {
      // Empty or invalid JSON
    }

    const signature = request.headers.get('x-notion-signature');
    const timestamp = request.headers.get('x-notion-timestamp');
    const isValidSignature = verifyNotionSignature(bodyText, signature, timestamp);
    const isValidBearer = validateBearerSecret(request, process.env.REVALIDATION_SECRET);

    if (!isValidSignature && !isValidBearer) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const updatedPages: string[] = [];
    if (payload.type === 'page_updated' || payload.type === 'page_created') {
      updatedPages.push((payload.page_id as string) || 'unknown');
    }

    const requestedPaths = Array.isArray(payload.paths)
      ? payload.paths.filter((p): p is string => typeof p === 'string' && p.startsWith('/'))
      : [];

    const pathsToRevalidate = applyRevalidatePaths(
      requestedPaths.length > 0 ? requestedPaths : DEFAULT_REVALIDATE_PATHS
    );

    const logSource =
      typeof payload.source === 'string' && payload.source.length > 0
        ? payload.source.slice(0, 50)
        : isValidSignature
          ? 'notion-webhook'
          : 'manual';

    if (isDatabaseReady() && payload.skipSyncLog !== true) {
      try {
        await db.insert(syncLog).values({
          source: logSource,
          status: 'success',
          itemsUpdated: updatedPages.length || pathsToRevalidate.length,
          details: {
            paths: pathsToRevalidate,
            updatedPages,
            webhookType: payload.type || 'unknown',
            timestamp: new Date().toISOString(),
          },
        });
      } catch (logError) {
        console.error('Failed to log sync:', logError);
      }
    }

    return NextResponse.json({
      success: true,
      revalidated: true,
      paths: pathsToRevalidate,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error('Revalidation error:', error);

    if (isDatabaseReady()) {
      try {
        await db.insert(syncLog).values({
          source: 'notion-webhook',
          status: 'error',
          itemsUpdated: 0,
          details: {
            error: error instanceof Error ? error.message : 'Unknown error',
            timestamp: new Date().toISOString(),
          },
        });
      } catch (logError) {
        console.error('Failed to log sync error:', logError);
      }
    }

    return NextResponse.json(
      { success: false, error: 'Revalidation failed' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const secretParam = request.nextUrl.searchParams.get('secret');
  const expectedSecret = process.env.REVALIDATION_SECRET;

  if (!expectedSecret || !secretParam || !constantTimeTokenEqual(secretParam, expectedSecret)) {
    return NextResponse.json(
      { success: false, error: 'Invalid secret' },
      { status: 401 }
    );
  }

  const paths = applyRevalidatePaths(DEFAULT_REVALIDATE_PATHS);

  return NextResponse.json({
    success: true,
    revalidated: true,
    paths,
    timestamp: Date.now(),
  });
}
