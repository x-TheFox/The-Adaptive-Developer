import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { computeBehaviorBatchDeltas, mergeUniqueStrings } from './tracking';

const ORIGINAL_ENV = { ...process.env };

describe('computeBehaviorBatchDeltas', () => {
  it('computes incremental counts, normalized scroll depth, flags, and deduplicated keywords/paths', () => {
    const deltas = computeBehaviorBatchDeltas([
      {
        sessionId: 's1',
        timestamp: 1000,
        type: 'pageview',
        data: { path: '/' },
      },
      {
        sessionId: 's1',
        timestamp: 2000,
        type: 'time',
        data: { timeOnPage: 4500, path: '/' },
      },
      {
        sessionId: 's1',
        timestamp: 2500,
        type: 'time',
        data: { timeOnPage: 8000, path: '/projects' }, // non-homepage time does not inflate timeOnHomepage
      },
      {
        sessionId: 's1',
        timestamp: 3000,
        type: 'scroll',
        data: { depth: 40, maxDepth: 75 },
      },
      {
        sessionId: 's1',
        timestamp: 3500,
        type: 'scroll',
        data: { depth: 20, maxDepth: 50 },
      },
      {
        sessionId: 's1',
        timestamp: 4000,
        type: 'click',
        data: { element: 'download-resume', section: 'hero' },
      },
      {
        sessionId: 's1',
        timestamp: 4100,
        type: 'click',
        data: { element: 'github-repo', section: 'projects' },
      },
      {
        sessionId: 's1',
        timestamp: 4200,
        type: 'click',
        data: { element: 'case-study-card', section: 'design' },
      },
      {
        sessionId: 's1',
        timestamp: 4300,
        type: 'click',
        data: { element: 'voxel-demo-trigger', path: '/intake' },
      },
      {
        sessionId: 's1',
        timestamp: 5000,
        type: 'hover',
        data: { section: 'architecture', keywords: ['WebGL', 'TypeScript', 'webgl'], duration: 500 },
      },
      {
        sessionId: 's1',
        timestamp: 5500,
        type: 'interaction',
        data: { interactionType: 'animation' },
      },
      {
        sessionId: 's1',
        timestamp: 5600,
        type: 'interaction',
        data: { interactionType: 'demo' },
      },
      {
        sessionId: 's1',
        timestamp: 6000,
        type: 'navigation',
        data: { from: '/', to: '/projects', sequence: ['/', '/projects', '/'] },
      },
      {
        sessionId: 's1',
        timestamp: 7000,
        type: 'idle',
        data: { idleDuration: 15000 },
      },
    ]);

    expect(deltas.timeOnHomepageDelta).toBe(4.5);
    expect(deltas.maxScrollDepth).toBe(0.75);
    expect(deltas.clickedResume).toBe(true);
    expect(deltas.openedCodeSamplesDelta).toBe(1);
    expect(deltas.visitedProjectsDelta).toBe(1);
    expect(deltas.openedDesignShowcase).toBe(true);
    expect(deltas.playedDemosDelta).toBe(2); // click voxel-demo + interaction demo
    expect(deltas.openedAiIntakeForm).toBe(true);
    expect(deltas.interactedWithAnimations).toBe(true);
    expect(deltas.idleTimeDelta).toBe(15);
    expect(deltas.hoveredKeywords).toEqual(['WebGL', 'TypeScript', 'architecture']);
    expect(deltas.navigationPath).toEqual(['/', '/projects']);
  });

  it('supports legacy cron event names like time_on_page, target, page, and keyword', () => {
    const deltas = computeBehaviorBatchDeltas([
      {
        type: 'time_on_page',
        data: { duration: 12000 },
      },
      {
        type: 'click',
        data: { target: 'resume-link' },
      },
      {
        type: 'navigation',
        data: { page: '/architecture' },
      },
      {
        type: 'hover',
        data: { keyword: 'Postgres' },
      },
    ]);

    expect(deltas.timeOnHomepageDelta).toBe(12);
    expect(deltas.clickedResume).toBe(true);
    expect(deltas.navigationPath).toEqual(['/architecture']);
    expect(deltas.hoveredKeywords).toEqual(['Postgres']);
  });

  it('mergeUniqueStrings deduplicates and respects maxItems', () => {
    expect(mergeUniqueStrings(['a', 'b'], ['b', 'c', 'a', 'd'], 3)).toEqual(['a', 'b', 'c']);
    expect(mergeUniqueStrings(['TypeScript'], ['typescript', 'Next.js'], 10, true)).toEqual([
      'TypeScript',
      'Next.js',
    ]);
  });
});

describe('GET /api/cron/aggregate auth', () => {
  beforeEach(() => {
    vi.resetModules();
    process.env = { ...ORIGINAL_ENV };
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('returns 401 when CRON_SECRET bearer header is missing or invalid', async () => {
    process.env.CRON_SECRET = 'super-secret-cron-token';
    const { GET } = await import('@/app/api/cron/aggregate/route');

    const unauthRes = await GET(new Request('https://samadrian.pro/api/cron/aggregate'));
    expect(unauthRes.status).toBe(401);

    const wrongRes = await GET(
      new Request('https://samadrian.pro/api/cron/aggregate', {
        headers: { authorization: 'Bearer wrong-token' },
      })
    );
    expect(wrongRes.status).toBe(401);
  });

  it('aggregates behaviorLogs with time/time_on_page and atomic GREATEST/COALESCE SQL upserts when authorized', async () => {
    process.env.CRON_SECRET = 'super-secret-cron-token';
    const { PgDialect } = await import('drizzle-orm/pg-core');
    const dialect = new PgDialect();

    const capturedUpsertSets: Array<Record<string, unknown>> = [];
    const oldTs = new Date(Date.now() - 48 * 60 * 60 * 1000);

    let selectIdx = 0;
    const selectMock = vi.fn(() => ({
      from: vi.fn(() => {
        const current = selectIdx++;
        if (current === 0) {
          return {
            where: vi.fn(() => ({
              groupBy: vi.fn().mockResolvedValue([{ sessionId: 'sess-1' }]),
            })),
          };
        }
        return {
          where: vi.fn().mockResolvedValue([
            { sessionId: 'sess-1', eventType: 'time_on_page', data: { duration: 5000 }, timestamp: oldTs },
            { sessionId: 'sess-1', eventType: 'click', data: { element: 'resume-download' }, timestamp: oldTs },
          ]),
        };
      }),
    }));

    const insertMock = vi.fn(() => ({
      values: vi.fn(() => ({
        onConflictDoUpdate: vi.fn((arg: { set: Record<string, unknown> }) => {
          capturedUpsertSets.push(arg.set);
          return Promise.resolve(undefined);
        }),
      })),
    }));

    const deleteMock = vi.fn(() => ({
      where: vi.fn().mockResolvedValue(undefined),
    }));

    vi.doMock('@/lib/db', async () => {
      const schema = await import('@/lib/db/schema');
      return {
        ...schema,
        isDatabaseReady: () => true,
        db: { select: selectMock, insert: insertMock, delete: deleteMock },
      };
    });

    const { GET } = await import('@/app/api/cron/aggregate/route');
    const res = await GET(
      new Request('https://samadrian.pro/api/cron/aggregate', {
        headers: { authorization: 'Bearer super-secret-cron-token' },
      })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { success: boolean; aggregatedSessions: number };
    expect(body.success).toBe(true);
    expect(body.aggregatedSessions).toBe(1);

    expect(capturedUpsertSets).toHaveLength(1);
    const setObj = capturedUpsertSets[0];
    const timeSql = dialect.sqlToQuery(setObj.timeOnHomepage as Parameters<typeof dialect.sqlToQuery>[0]);
    const resumeSql = dialect.sqlToQuery(setObj.clickedResume as Parameters<typeof dialect.sqlToQuery>[0]);
    expect(timeSql.sql).toContain('GREATEST(COALESCE(');
    expect(resumeSql.sql).toContain('COALESCE(');
    expect(resumeSql.sql).toContain(' OR ');

    vi.doUnmock('@/lib/db');
  });
});

describe('POST /api/track atomic SQL increments & boolean OR merges', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.doUnmock('@/lib/db');
  });

  it('builds atomic COALESCE + delta increments, GREATEST scroll depth, OR booleans, and JSONB merges', async () => {
    vi.resetModules();
    const { NextRequest } = await import('next/server');
    const { PgDialect } = await import('drizzle-orm/pg-core');
    const dialect = new PgDialect();

    let capturedConflictSet: Record<string, unknown> | null = null;
    let insertCount = 0;

    const insertMock = vi.fn(() => {
      const callIdx = insertCount++;
      if (callIdx === 0) {
        // sessions upsert
        return {
          values: vi.fn(() => ({
            onConflictDoUpdate: vi.fn(() => ({
              returning: vi.fn().mockResolvedValue([{ id: 'db-sess-uuid' }]),
            })),
          })),
        };
      }
      if (callIdx === 1) {
        // behaviorLogs insert
        return {
          values: vi.fn().mockResolvedValue(undefined),
        };
      }
      // aggregatedBehaviors upsert
      return {
        values: vi.fn(() => ({
          onConflictDoUpdate: vi.fn((arg: { set: Record<string, unknown> }) => {
            capturedConflictSet = arg.set;
            return Promise.resolve(undefined);
          }),
        })),
      };
    });

    vi.doMock('@/lib/db', async () => {
      const schema = await import('@/lib/db/schema');
      return {
        ...schema,
        isDatabaseReady: () => true,
        db: { insert: insertMock },
      };
    });

    const { POST } = await import('@/app/api/track/route');
    const req = new NextRequest('https://samadrian.pro/api/track', {
      method: 'POST',
      body: JSON.stringify({
        deviceType: 'desktop',
        events: [
          { sessionId: 'visitor-1', timestamp: 1000, type: 'time', data: { timeOnPage: 6000, path: '/' } },
          { sessionId: 'visitor-1', timestamp: 1500, type: 'scroll', data: { maxDepth: 85 } },
          { sessionId: 'visitor-1', timestamp: 2000, type: 'click', data: { element: 'resume-pdf', section: 'projects' } },
          { sessionId: 'visitor-1', timestamp: 2500, type: 'hover', data: { keywords: ['Next.js', 'WebGL'] } },
          { sessionId: 'visitor-1', timestamp: 3000, type: 'navigation', data: { to: '/projects' } },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(capturedConflictSet).not.toBeNull();

    const setMap = capturedConflictSet!;
    const timeSql = dialect.sqlToQuery(setMap.timeOnHomepage as Parameters<typeof dialect.sqlToQuery>[0]);
    expect(timeSql.sql).toMatch(/COALESCE\([^)]+\)\s*\+\s*\$/i);
    expect(timeSql.params).toContain(6);

    const scrollSql = dialect.sqlToQuery(setMap.scrollDepth as Parameters<typeof dialect.sqlToQuery>[0]);
    expect(scrollSql.sql).toMatch(/GREATEST\(COALESCE\([^)]+\)/i);
    expect(scrollSql.params).toContain(0.85);

    const projectsSql = dialect.sqlToQuery(setMap.visitedProjectsCount as Parameters<typeof dialect.sqlToQuery>[0]);
    expect(projectsSql.sql).toMatch(/COALESCE\([^)]+\)\s*\+\s*\$/i);
    expect(projectsSql.params).toContain(1);

    const resumeSql = dialect.sqlToQuery(setMap.clickedResume as Parameters<typeof dialect.sqlToQuery>[0]);
    expect(resumeSql.sql).toMatch(/COALESCE\([^)]+,\s*false\)\s+OR\s+\$/i);
    expect(resumeSql.params).toContain(true);

    const keywordsSql = dialect.sqlToQuery(setMap.hoveredKeywords as Parameters<typeof dialect.sqlToQuery>[0]);
    expect(keywordsSql.sql).toContain('jsonb_agg');
    expect(keywordsSql.sql).toContain('jsonb_array_elements_text');

    const navSql = dialect.sqlToQuery(setMap.navigationPath as Parameters<typeof dialect.sqlToQuery>[0]);
    expect(navSql.sql).toContain('jsonb_agg');
  });
});
