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
});
