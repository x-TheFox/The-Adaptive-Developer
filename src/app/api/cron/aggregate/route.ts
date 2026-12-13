import { NextResponse } from 'next/server';
import { eq, lt, sql } from 'drizzle-orm';
import { db, isDatabaseReady } from '@/lib/db';
import { aggregatedBehaviors, behaviorLogs, type AggregatedBehavior } from '@/lib/db/schema';
import { validateBearerSecret } from '@/lib/auth/api-key';
import {
  buildJsonbArrayMergeSql,
  computeBehaviorBatchDeltas,
} from '@/lib/clustering/tracking';
import { behaviorToVector } from '@/lib/clustering/vectors';

// Vercel Cron: runs daily at 3am UTC
// cron: 0 3 * * *

export async function GET(request: Request) {
  if (!validateBearerSecret(request, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isDatabaseReady()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const sessionsToAggregate = await db
      .select({ sessionId: behaviorLogs.sessionId })
      .from(behaviorLogs)
      .where(lt(behaviorLogs.timestamp, oneDayAgo))
      .groupBy(behaviorLogs.sessionId);

    let aggregatedCount = 0;

    for (const { sessionId } of sessionsToAggregate) {
      const logs = await db
        .select()
        .from(behaviorLogs)
        .where(eq(behaviorLogs.sessionId, sessionId));

      if (logs.length === 0) continue;

      const deltas = computeBehaviorBatchDeltas(
        logs.map((log) => ({
          type: log.eventType,
          data: (log.data ?? {}) as Record<string, unknown>,
        }))
      );

      const snapshotBehavior: AggregatedBehavior = {
        id: sessionId,
        sessionId,
        timeOnHomepage: deltas.timeOnHomepageDelta,
        scrollDepth: deltas.maxScrollDepth,
        clickedResume: deltas.clickedResume,
        openedCodeSamplesCount: deltas.openedCodeSamplesDelta,
        visitedProjectsCount: deltas.visitedProjectsDelta,
        openedDesignShowcase: deltas.openedDesignShowcase,
        playedDemosCount: deltas.playedDemosDelta,
        openedAiIntakeForm: deltas.openedAiIntakeForm,
        mouseHeatmapDensity: deltas.mouseHeatmapDensityDelta,
        navigationSpeed: 0.5,
        hoveredKeywords: deltas.hoveredKeywords,
        interactedWithAnimations: deltas.interactedWithAnimations,
        idleTime: deltas.idleTimeDelta,
        behaviorVector: [],
        navigationPath: deltas.navigationPath,
        updatedAt: now,
      };

      const vector = behaviorToVector(snapshotBehavior);

      const conflictSet: Record<string, unknown> = {
        behaviorVector: vector,
        scrollDepth: sql`GREATEST(COALESCE(${aggregatedBehaviors.scrollDepth}, 0), ${deltas.maxScrollDepth})`,
        clickedResume: sql`COALESCE(${aggregatedBehaviors.clickedResume}, false) OR ${deltas.clickedResume}`,
        openedCodeSamplesCount: sql`GREATEST(COALESCE(${aggregatedBehaviors.openedCodeSamplesCount}, 0), ${deltas.openedCodeSamplesDelta})`,
        visitedProjectsCount: sql`GREATEST(COALESCE(${aggregatedBehaviors.visitedProjectsCount}, 0), ${deltas.visitedProjectsDelta})`,
        openedDesignShowcase: sql`COALESCE(${aggregatedBehaviors.openedDesignShowcase}, false) OR ${deltas.openedDesignShowcase}`,
        playedDemosCount: sql`GREATEST(COALESCE(${aggregatedBehaviors.playedDemosCount}, 0), ${deltas.playedDemosDelta})`,
        openedAiIntakeForm: sql`COALESCE(${aggregatedBehaviors.openedAiIntakeForm}, false) OR ${deltas.openedAiIntakeForm}`,
        interactedWithAnimations: sql`COALESCE(${aggregatedBehaviors.interactedWithAnimations}, false) OR ${deltas.interactedWithAnimations}`,
        timeOnHomepage: sql`GREATEST(COALESCE(${aggregatedBehaviors.timeOnHomepage}, 0), ${deltas.timeOnHomepageDelta})`,
        idleTime: sql`GREATEST(COALESCE(${aggregatedBehaviors.idleTime}, 0), ${deltas.idleTimeDelta})`,
        mouseHeatmapDensity: sql`GREATEST(COALESCE(${aggregatedBehaviors.mouseHeatmapDensity}, 0), ${deltas.mouseHeatmapDensityDelta})`,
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
          behaviorVector: vector,
          scrollDepth: deltas.maxScrollDepth,
          clickedResume: deltas.clickedResume,
          openedCodeSamplesCount: deltas.openedCodeSamplesDelta,
          visitedProjectsCount: deltas.visitedProjectsDelta,
          openedDesignShowcase: deltas.openedDesignShowcase,
          playedDemosCount: deltas.playedDemosDelta,
          openedAiIntakeForm: deltas.openedAiIntakeForm,
          interactedWithAnimations: deltas.interactedWithAnimations,
          timeOnHomepage: deltas.timeOnHomepageDelta,
          idleTime: deltas.idleTimeDelta,
          mouseHeatmapDensity: deltas.mouseHeatmapDensityDelta,
          navigationPath: deltas.navigationPath,
          hoveredKeywords: deltas.hoveredKeywords,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: aggregatedBehaviors.sessionId,
          set: conflictSet,
        });

      aggregatedCount++;
    }

    await db.delete(behaviorLogs).where(lt(behaviorLogs.timestamp, sevenDaysAgo));

    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    await db
      .delete(aggregatedBehaviors)
      .where(lt(aggregatedBehaviors.updatedAt, thirtyDaysAgo));

    return NextResponse.json({
      success: true,
      aggregatedSessions: aggregatedCount,
      message: `Aggregated ${aggregatedCount} sessions, cleaned up old logs`,
      timestamp: now.toISOString(),
    });
  } catch (error) {
    console.error('Cron aggregation error:', error);
    return NextResponse.json(
      { error: 'Aggregation failed', details: String(error) },
      { status: 500 }
    );
  }
}
