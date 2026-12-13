import { NextRequest, NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, isDatabaseReady, behaviorLogs, sessions, aggregatedBehaviors } from '@/lib/db';
import {
  buildJsonbArrayMergeSql,
  computeBehaviorBatchDeltas,
} from '@/lib/clustering/tracking';
import { hashString } from '@/lib/utils';
import type { BehaviorEvent } from '@/types/behavior';

export const runtime = 'edge';

const BehaviorEventSchema = z.object({
  sessionId: z.string().trim().min(1),
  timestamp: z.number().finite(),
  type: z.enum([
    'pageview',
    'scroll',
    'click',
    'hover',
    'time',
    'navigation',
    'interaction',
    'idle',
  ]),
  data: z.record(z.string(), z.unknown()).default({}),
});

const TrackRequestSchema = z.object({
  events: z.array(BehaviorEventSchema).min(1, 'No events provided').max(100),
  deviceType: z.enum(['desktop', 'mobile', 'tablet']).optional(),
});

async function updateAggregatedBehaviors(
  sessionId: string,
  events: BehaviorEvent[]
): Promise<void> {
  const deltas = computeBehaviorBatchDeltas(events);
  const now = new Date();

  const conflictSet: Record<string, unknown> = {
    timeOnHomepage: sql`COALESCE(${aggregatedBehaviors.timeOnHomepage}, 0) + ${deltas.timeOnHomepageDelta}`,
    scrollDepth: sql`GREATEST(COALESCE(${aggregatedBehaviors.scrollDepth}, 0), ${deltas.maxScrollDepth})`,
    clickedResume: sql`COALESCE(${aggregatedBehaviors.clickedResume}, false) OR ${deltas.clickedResume}`,
    openedCodeSamplesCount: sql`COALESCE(${aggregatedBehaviors.openedCodeSamplesCount}, 0) + ${deltas.openedCodeSamplesDelta}`,
    visitedProjectsCount: sql`COALESCE(${aggregatedBehaviors.visitedProjectsCount}, 0) + ${deltas.visitedProjectsDelta}`,
    openedDesignShowcase: sql`COALESCE(${aggregatedBehaviors.openedDesignShowcase}, false) OR ${deltas.openedDesignShowcase}`,
    playedDemosCount: sql`COALESCE(${aggregatedBehaviors.playedDemosCount}, 0) + ${deltas.playedDemosDelta}`,
    openedAiIntakeForm: sql`COALESCE(${aggregatedBehaviors.openedAiIntakeForm}, false) OR ${deltas.openedAiIntakeForm}`,
    interactedWithAnimations: sql`COALESCE(${aggregatedBehaviors.interactedWithAnimations}, false) OR ${deltas.interactedWithAnimations}`,
    idleTime: sql`COALESCE(${aggregatedBehaviors.idleTime}, 0) + ${deltas.idleTimeDelta}`,
    mouseHeatmapDensity: sql`LEAST(1, COALESCE(${aggregatedBehaviors.mouseHeatmapDensity}, 0) + ${deltas.mouseHeatmapDensityDelta})`,
    updatedAt: now,
  };

  if (deltas.hoveredKeywords.length > 0) {
    conflictSet.hoveredKeywords = buildJsonbArrayMergeSql(
      aggregatedBehaviors.hoveredKeywords,
      deltas.hoveredKeywords
    );
  }

  if (deltas.navigationPath.length > 0) {
    conflictSet.navigationPath = buildJsonbArrayMergeSql(
      aggregatedBehaviors.navigationPath,
      deltas.navigationPath
    );
  }

  await db
    .insert(aggregatedBehaviors)
    .values({
      sessionId,
      timeOnHomepage: deltas.timeOnHomepageDelta,
      scrollDepth: deltas.maxScrollDepth,
      clickedResume: deltas.clickedResume,
      openedCodeSamplesCount: deltas.openedCodeSamplesDelta,
      visitedProjectsCount: deltas.visitedProjectsDelta,
      openedDesignShowcase: deltas.openedDesignShowcase,
      playedDemosCount: deltas.playedDemosDelta,
      openedAiIntakeForm: deltas.openedAiIntakeForm,
      interactedWithAnimations: deltas.interactedWithAnimations,
      idleTime: deltas.idleTimeDelta,
      mouseHeatmapDensity: deltas.mouseHeatmapDensityDelta,
      hoveredKeywords: deltas.hoveredKeywords,
      navigationPath: deltas.navigationPath,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: aggregatedBehaviors.sessionId,
      set: conflictSet,
    });
}

export async function POST(request: NextRequest) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body' },
        { status: 400 }
      );
    }

    const parsed = TrackRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'No valid events provided' },
        { status: 400 }
      );
    }

    const { events, deviceType } = parsed.data;
    const sessionId = events[0].sessionId;
    const fingerprintHash = hashString(sessionId);

    if (isDatabaseReady()) {
      try {
        const [sessionRow] = await db
          .insert(sessions)
          .values({
            fingerprintHash,
            deviceType: deviceType || 'desktop',
            consentGiven: true,
          })
          .onConflictDoUpdate({
            target: sessions.fingerprintHash,
            set: {
              lastSeen: new Date(),
              consentGiven: true,
              ...(deviceType ? { deviceType } : {}),
            },
          })
          .returning({ id: sessions.id });

        const dbSessionId = sessionRow.id;
        const typedEvents = events as unknown as BehaviorEvent[];

        await db.insert(behaviorLogs).values(
          typedEvents.map((event) => ({
            sessionId: dbSessionId,
            eventType: event.type,
            data: event.data,
            timestamp: new Date(event.timestamp),
          }))
        );

        await updateAggregatedBehaviors(dbSessionId, typedEvents);
      } catch (dbError) {
        console.error('Database tracking error:', dbError);
      }
    }

    return NextResponse.json({
      success: true,
      eventsProcessed: events.length,
    });
  } catch (error) {
    console.error('Track error:', error);
    return NextResponse.json({ success: false, error: 'Internal error' }, { status: 500 });
  }
}
