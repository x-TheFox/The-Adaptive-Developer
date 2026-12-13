import { revalidatePath } from 'next/cache';
import { db, isDatabaseReady } from '@/lib/db';
import { syncLog } from '@/lib/db/schema';
import type { RevalidatePortfolioFn, RevalidateSource } from '@/lib/contracts/cms';

export const DEFAULT_PORTFOLIO_PATHS = [
  '/',
  '/projects',
  '/projects/[slug]',
  '/case-studies',
  '/case-studies/[slug]',
  '/architecture',
  '/architecture/[slug]',
  '/now',
] as const;

function normalizePaths(paths?: string[]): string[] {
  const candidate = paths && paths.length > 0 ? paths : [...DEFAULT_PORTFOLIO_PATHS];
  return Array.from(
    new Set(candidate.filter((p): p is string => typeof p === 'string' && p.startsWith('/')))
  );
}

async function logRevalidation(
  source: RevalidateSource,
  status: 'success' | 'error',
  paths: string[],
  details?: Record<string, unknown>
): Promise<void> {
  if (!isDatabaseReady()) {
    return;
  }

  try {
    await db.insert(syncLog).values({
      source,
      status,
      itemsUpdated: status === 'success' ? paths.length : 0,
      details: {
        paths,
        ...details,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Failed to write revalidation sync_log:', error);
  }
}

/**
 * Revalidate portfolio ISR paths across Next.js server runtime and CLI stdio (MCP).
 * - Inside Next.js runtime: uses `revalidatePath`.
 * - From CLI stdio (or when static generation store is unavailable): POSTs to
 *   `${NEXT_PUBLIC_SITE_URL || 'https://samadrian.pro'}/api/notion/revalidate`
 *   with `REVALIDATION_SECRET`.
 * - Always logs the attempt to `syncLog` when DB is ready.
 */
export const revalidatePortfolioPaths: RevalidatePortfolioFn = async (
  paths?: string[],
  source: RevalidateSource = 'cms'
): Promise<{ revalidated: boolean; paths: string[] }> => {
  const targetPaths = normalizePaths(paths);
  if (targetPaths.length === 0) {
    await logRevalidation(source, 'success', [], { mode: 'noop' });
    return { revalidated: true, paths: [] };
  }

  if (process.env.NEXT_RUNTIME) {
    try {
      for (const path of targetPaths) {
        if (path.includes('[')) {
          revalidatePath(path, 'page');
        } else {
          revalidatePath(path);
        }
      }
      await logRevalidation(source, 'success', targetPaths, { mode: 'next-runtime' });
      return { revalidated: true, paths: targetPaths };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes('static generation store missing') && !message.includes('revalidatePath')) {
        await logRevalidation(source, 'error', targetPaths, {
          mode: 'next-runtime',
          error: message,
        });
        return { revalidated: false, paths: targetPaths };
      }
    }
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://samadrian.pro').replace(/\/$/, '');
  const secret = process.env.REVALIDATION_SECRET;

  if (!secret) {
    await logRevalidation(source, 'error', targetPaths, {
      mode: 'http-fallback',
      error: 'REVALIDATION_SECRET is not configured',
    });
    return { revalidated: false, paths: targetPaths };
  }

  try {
    const response = await fetch(`${siteUrl}/api/notion/revalidate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        paths: targetPaths,
        source,
        skipSyncLog: true,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      await logRevalidation(source, 'error', targetPaths, {
        mode: 'http-fallback',
        siteUrl,
        statusCode: response.status,
        error: errorText.slice(0, 300) || response.statusText,
      });
      return { revalidated: false, paths: targetPaths };
    }

    await logRevalidation(source, 'success', targetPaths, {
      mode: 'http-fallback',
      siteUrl,
    });
    return { revalidated: true, paths: targetPaths };
  } catch (error) {
    await logRevalidation(source, 'error', targetPaths, {
      mode: 'http-fallback',
      siteUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    return { revalidated: false, paths: targetPaths };
  }
};
