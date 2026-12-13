import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('revalidatePortfolioPaths', () => {
  const originalNextRuntime = process.env.NEXT_RUNTIME;
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const originalSecret = process.env.REVALIDATION_SECRET;

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    if (originalNextRuntime === undefined) delete process.env.NEXT_RUNTIME;
    else process.env.NEXT_RUNTIME = originalNextRuntime;

    if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;

    if (originalSecret === undefined) delete process.env.REVALIDATION_SECRET;
    else process.env.REVALIDATION_SECRET = originalSecret;

    vi.restoreAllMocks();
    vi.doUnmock('next/cache');
    vi.doUnmock('@/lib/db');
  });

  it('uses revalidatePath inside Next.js runtime and logs to syncLog', async () => {
    process.env.NEXT_RUNTIME = 'nodejs';
    const revalidatePathMock = vi.fn();
    const insertValuesMock = vi.fn().mockResolvedValue(undefined);
    const insertMock = vi.fn(() => ({ values: insertValuesMock }));

    vi.doMock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
    vi.doMock('@/lib/db', () => ({
      isDatabaseReady: () => true,
      db: { insert: insertMock },
    }));

    const { revalidatePortfolioPaths } = await import('./revalidation');
    const result = await revalidatePortfolioPaths(['/', '/projects/[slug]'], 'cms');

    expect(result).toEqual({ revalidated: true, paths: ['/', '/projects/[slug]'] });
    expect(revalidatePathMock).toHaveBeenCalledWith('/');
    expect(revalidatePathMock).toHaveBeenCalledWith('/projects/[slug]', 'page');
    expect(insertValuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'cms',
        status: 'success',
        itemsUpdated: 2,
      })
    );
  });

  it('posts to /api/notion/revalidate from CLI stdio and logs to syncLog', async () => {
    delete process.env.NEXT_RUNTIME;
    process.env.NEXT_PUBLIC_SITE_URL = 'https://samadrian.pro';
    process.env.REVALIDATION_SECRET = 'reval-secret';

    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const insertValuesMock = vi.fn().mockResolvedValue(undefined);
    const insertMock = vi.fn(() => ({ values: insertValuesMock }));
    vi.doMock('next/cache', () => ({ revalidatePath: vi.fn() }));
    vi.doMock('@/lib/db', () => ({
      isDatabaseReady: () => true,
      db: { insert: insertMock },
    }));

    const { revalidatePortfolioPaths } = await import('./revalidation');
    const result = await revalidatePortfolioPaths(['/projects', '/now'], 'mcp');

    expect(result).toEqual({ revalidated: true, paths: ['/projects', '/now'] });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://samadrian.pro/api/notion/revalidate',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer reval-secret',
        }),
      })
    );
    expect(insertValuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'mcp',
        status: 'success',
        itemsUpdated: 2,
      })
    );
  });
});
