import { sql, type AnyColumn } from 'drizzle-orm';
import type { BehaviorEvent, BehaviorEventData, BehaviorEventType } from '@/types/behavior';

export function buildJsonbArrayMergeSql(
  column: AnyColumn,
  additions: string[],
  maxItems = 100
) {
  return sql`(
    SELECT COALESCE(jsonb_agg(elem ORDER BY first_ord), '[]'::jsonb)
    FROM (
      SELECT elem, MIN(ord) AS first_ord
      FROM (
        SELECT value AS elem, ordinality AS ord
        FROM jsonb_array_elements_text(
          CASE
            WHEN jsonb_typeof(${column}) = 'array' THEN ${column}
            ELSE '[]'::jsonb
          END
        ) WITH ORDINALITY AS existing(value, ordinality)
        UNION ALL
        SELECT value AS elem, 100000 + ordinality AS ord
        FROM jsonb_array_elements_text(CAST(${JSON.stringify(additions)} AS jsonb)) WITH ORDINALITY AS incoming(value, ordinality)
      ) combined
      GROUP BY elem
      ORDER BY first_ord
      LIMIT ${maxItems}
    ) deduped
  )`;
}

export interface BehaviorBatchDeltas {
  timeOnHomepageDelta: number;
  maxScrollDepth: number; // Normalized 0..1
  clickedResume: boolean;
  openedCodeSamplesDelta: number;
  visitedProjectsDelta: number;
  openedDesignShowcase: boolean;
  playedDemosDelta: number;
  openedAiIntakeForm: boolean;
  interactedWithAnimations: boolean;
  idleTimeDelta: number;
  mouseHeatmapDensityDelta: number;
  hoveredKeywords: string[];
  navigationPath: string[];
}

export interface RawBehaviorEventInput {
  type: BehaviorEventType | string;
  data: BehaviorEventData & Record<string, unknown>;
}

const MAX_LIST_ITEMS = 100;

export function mergeUniqueStrings(
  existing: string[],
  additions: string[],
  maxItems = MAX_LIST_ITEMS,
  caseInsensitive = false
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const key = caseInsensitive ? trimmed.toLowerCase() : trimmed;
    if (seen.has(key)) return;
    seen.add(key);
    result.push(trimmed);
  };

  for (const item of existing) {
    if (typeof item === 'string') push(item);
    if (result.length >= maxItems) return result;
  }

  for (const item of additions) {
    if (typeof item === 'string') push(item);
    if (result.length >= maxItems) return result;
  }

  return result;
}

function normalizeScrollDepth(rawDepth: number): number {
  if (!Number.isFinite(rawDepth) || rawDepth <= 0) return 0;
  // Values strictly between 0 and 1 are already normalized; integer percentages (1..100) divide by 100.
  const normalized = rawDepth > 0 && rawDepth < 1 ? rawDepth : rawDepth / 100;
  return Math.max(0, Math.min(1, normalized));
}

function addKeyword(
  keywords: string[],
  seenLower: Set<string>,
  raw: unknown
): void {
  if (typeof raw !== 'string') return;
  const trimmed = raw.trim().slice(0, 80);
  if (!trimmed) return;
  const lower = trimmed.toLowerCase();
  if (seenLower.has(lower)) return;
  seenLower.add(lower);
  if (keywords.length < MAX_LIST_ITEMS) {
    keywords.push(trimmed);
  }
}

function addNavPath(
  paths: string[],
  seenPaths: Set<string>,
  raw: unknown
): void {
  if (typeof raw !== 'string') return;
  const trimmed = raw.trim().slice(0, 200);
  if (!trimmed) return;
  if (seenPaths.has(trimmed)) return;
  seenPaths.add(trimmed);
  if (paths.length < MAX_LIST_ITEMS) {
    paths.push(trimmed);
  }
}

/**
 * Pure helper computing atomic behavior metric deltas & deduplicated arrays
 * from a batch of raw behavior events.
 */
export function computeBehaviorBatchDeltas(
  events: Array<BehaviorEvent | RawBehaviorEventInput>
): BehaviorBatchDeltas {
  let timeOnHomepageDelta = 0;
  let maxScrollDepth = 0;
  let clickedResume = false;
  let openedCodeSamplesDelta = 0;
  let visitedProjectsDelta = 0;
  let openedDesignShowcase = false;
  let playedDemosDelta = 0;
  let openedAiIntakeForm = false;
  let interactedWithAnimations = false;
  let idleTimeDelta = 0;
  let mouseHeatmapDensityDelta = 0;

  const hoveredKeywords: string[] = [];
  const seenKeywordsLower = new Set<string>();
  const navigationPath: string[] = [];
  const seenNavPaths = new Set<string>();

  for (const event of events) {
    const data = (event.data ?? {}) as BehaviorEventData & Record<string, unknown>;

    switch (event.type) {
      case 'pageview': {
        addNavPath(navigationPath, seenNavPaths, data.path);
        break;
      }

      case 'time':
      case 'time_on_page': {
        const rawDurationMs =
          typeof data.timeOnPage === 'number' && Number.isFinite(data.timeOnPage)
            ? data.timeOnPage
            : typeof data.duration === 'number' && Number.isFinite(data.duration)
              ? data.duration
              : 0;
        const isHomepage = !data.path || data.path === '/';
        if (isHomepage && rawDurationMs > 0) {
          timeOnHomepageDelta += Math.min(rawDurationMs / 1000, 3600);
        }
        break;
      }

      case 'scroll': {
        const rawDepth =
          typeof data.maxDepth === 'number'
            ? data.maxDepth
            : typeof data.depth === 'number'
              ? data.depth
              : null;
        if (rawDepth !== null) {
          maxScrollDepth = Math.max(maxScrollDepth, normalizeScrollDepth(rawDepth));
        }
        break;
      }

      case 'click': {
        const element = String(data.element ?? data.target ?? '').toLowerCase();
        const section = String(data.section ?? '').toLowerCase();
        const path = String(data.path ?? '').toLowerCase();
        const elementType = String(data.elementType ?? '').toLowerCase();

        if (element.includes('resume') || element.includes('cv') || section === 'resume') {
          clickedResume = true;
        }
        if (
          element.includes('code') ||
          element.includes('github') ||
          elementType === 'code' ||
          section === 'code' ||
          section === 'skills'
        ) {
          openedCodeSamplesDelta += 1;
        }
        if (element.includes('project') || section === 'projects') {
          visitedProjectsDelta += 1;
        }
        if (
          element.includes('design') ||
          element.includes('case-stud') ||
          section === 'design' ||
          section === 'case-studies'
        ) {
          openedDesignShowcase = true;
        }
        if (
          element.includes('demo') ||
          element.includes('game') ||
          element.includes('webgl') ||
          element.includes('shockwave') ||
          element.includes('voxel')
        ) {
          playedDemosDelta += 1;
        }
        if (
          element.includes('intake') ||
          element.includes('contact') ||
          path === '/intake' ||
          section === 'contact'
        ) {
          openedAiIntakeForm = true;
        }
        mouseHeatmapDensityDelta += 0.01;
        break;
      }

      case 'hover': {
        if (Array.isArray(data.keywords)) {
          for (const kw of data.keywords) {
            addKeyword(hoveredKeywords, seenKeywordsLower, kw);
          }
        }
        if (typeof data.keyword === 'string') {
          addKeyword(hoveredKeywords, seenKeywordsLower, data.keyword);
        }
        if (typeof data.section === 'string') {
          addKeyword(hoveredKeywords, seenKeywordsLower, data.section);
        }
        const durationMs =
          typeof data.duration === 'number' && Number.isFinite(data.duration) && data.duration > 0
            ? data.duration
            : 200;
        mouseHeatmapDensityDelta += Math.min(0.05, durationMs / 20000);
        break;
      }

      case 'interaction': {
        const interactionType = String(data.interactionType ?? '').toLowerCase();
        if (interactionType === 'animation') {
          interactedWithAnimations = true;
        } else if (interactionType === 'demo') {
          playedDemosDelta += 1;
          interactedWithAnimations = true;
        } else if (interactionType === 'code') {
          openedCodeSamplesDelta += 1;
        } else if (interactionType === 'form') {
          openedAiIntakeForm = true;
        } else if (interactionType === 'chat') {
          mouseHeatmapDensityDelta += 0.02;
        }

        if (Array.isArray(data.keywords)) {
          for (const kw of data.keywords) {
            addKeyword(hoveredKeywords, seenKeywordsLower, kw);
          }
        }
        if (typeof data.section === 'string') {
          addKeyword(hoveredKeywords, seenKeywordsLower, data.section);
        }
        break;
      }

      case 'idle': {
        if (
          typeof data.idleDuration === 'number' &&
          Number.isFinite(data.idleDuration) &&
          data.idleDuration > 0
        ) {
          idleTimeDelta += Math.min(data.idleDuration / 1000, 3600);
        }
        break;
      }

      case 'navigation': {
        if (Array.isArray(data.sequence)) {
          for (const p of data.sequence) {
            addNavPath(navigationPath, seenNavPaths, p);
          }
        }
        addNavPath(navigationPath, seenNavPaths, data.from);
        addNavPath(navigationPath, seenNavPaths, data.to);
        addNavPath(navigationPath, seenNavPaths, data.page);
        addNavPath(navigationPath, seenNavPaths, data.path);
        break;
      }
    }
  }

  return {
    timeOnHomepageDelta,
    maxScrollDepth,
    clickedResume,
    openedCodeSamplesDelta,
    visitedProjectsDelta,
    openedDesignShowcase,
    playedDemosDelta,
    openedAiIntakeForm,
    interactedWithAnimations,
    idleTimeDelta,
    mouseHeatmapDensityDelta: Math.min(1, mouseHeatmapDensityDelta),
    hoveredKeywords,
    navigationPath,
  };
}
