import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db, sessions, aggregatedBehaviors } from '@/lib/db';
import { hashString } from '@/lib/utils';
import { classifyByVector } from '@/lib/clustering/centroids';
import { behaviorToVector } from '@/lib/clustering/vectors';
import {
  generateObjectWithFallback,
  getClassificationPrompt,
  isAnyAIProviderConfigured,
} from '@/lib/ai';
import {
  PersonaClassificationSchema,
  PersonaMoodSchema,
  PersonaTypeSchema,
} from '@/lib/contracts/ai';
import { DEFAULT_PERSONA, type PersonaClassification } from '@/types/persona';

const ClassifyRequestSchema = z.object({
  sessionId: z.string().trim().min(1),
  useAI: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  try {
    const raw = await request.text();
    if (!raw) {
      return NextResponse.json(
        { success: false, error: 'Empty request body' },
        { status: 400 }
      );
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(raw);
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON body' },
        { status: 400 }
      );
    }

    const parsed = ClassifyRequestSchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'No session ID provided' },
        { status: 400 }
      );
    }

    const { sessionId, useAI } = parsed.data;

    if (!process.env.DATABASE_URL) {
      return NextResponse.json({
        success: true,
        classification: {
          persona: DEFAULT_PERSONA,
          confidence: 0.5,
          mood: 'exploratory',
        } satisfies PersonaClassification,
        source: 'default',
      });
    }

    const fingerprintHash = hashString(sessionId);

    const existingSessions = await db
      .select()
      .from(sessions)
      .where(eq(sessions.fingerprintHash, fingerprintHash))
      .limit(1);

    if (existingSessions.length === 0) {
      return NextResponse.json({
        success: true,
        classification: {
          persona: DEFAULT_PERSONA,
          confidence: 0.3,
          mood: 'exploratory',
        } satisfies PersonaClassification,
        source: 'new-visitor',
      });
    }

    const session = existingSessions[0];

    // Return cached high-confidence classification when already established
    const parsedCachedPersona = PersonaTypeSchema.safeParse(session.persona);
    const parsedCachedMood = PersonaMoodSchema.safeParse(session.mood);
    if (
      parsedCachedPersona.success &&
      typeof session.confidence === 'number' &&
      session.confidence > 0.7
    ) {
      return NextResponse.json({
        success: true,
        classification: {
          persona: parsedCachedPersona.data,
          confidence: session.confidence,
          mood: parsedCachedMood.success ? parsedCachedMood.data : 'focused',
        } satisfies PersonaClassification,
        source: 'cached',
      });
    }

    const behaviors = await db
      .select()
      .from(aggregatedBehaviors)
      .where(eq(aggregatedBehaviors.sessionId, session.id))
      .limit(1);

    if (behaviors.length === 0) {
      return NextResponse.json({
        success: true,
        classification: {
          persona: DEFAULT_PERSONA,
          confidence: 0.3,
          mood: 'exploratory',
        } satisfies PersonaClassification,
        source: 'insufficient-data',
      });
    }

    const behavior = behaviors[0];
    const vector = behaviorToVector(behavior);
    const vectorResult = classifyByVector(vector);

    let finalClassification: PersonaClassification = {
      persona: vectorResult.persona,
      confidence: vectorResult.confidence,
      mood: inferMood(behavior),
    };
    let source = 'vector';

    if (useAI && vectorResult.confidence < 0.6 && isAnyAIProviderConfigured()) {
      try {
        const aiClassification = await classifyWithAI(behavior);
        if (aiClassification) {
          finalClassification = {
            persona: aiClassification.persona,
            confidence: (vectorResult.confidence + aiClassification.confidence) / 2,
            mood: aiClassification.mood,
            reasoning: aiClassification.reasoning,
          };
          source = 'hybrid';
        }
      } catch (err) {
        console.warn('AI edge-case classification fell back to vector:', err);
      }
    }

    await db
      .update(sessions)
      .set({
        persona: finalClassification.persona,
        confidence: finalClassification.confidence,
        mood: finalClassification.mood,
      })
      .where(eq(sessions.id, session.id));

    await db
      .update(aggregatedBehaviors)
      .set({ behaviorVector: vector })
      .where(eq(aggregatedBehaviors.sessionId, session.id));

    return NextResponse.json({
      success: true,
      classification: finalClassification,
      source,
      vector,
      allScores: vectorResult.allScores,
    });
  } catch (error) {
    console.error('Classification error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal error',
        classification: {
          persona: DEFAULT_PERSONA,
          confidence: 0.3,
          mood: 'exploratory',
        } satisfies PersonaClassification,
      },
      { status: 500 }
    );
  }
}

async function classifyWithAI(
  behavior: typeof aggregatedBehaviors.$inferSelect
): Promise<PersonaClassification | null> {
  const navPath = Array.isArray(behavior.navigationPath)
    ? (behavior.navigationPath as string[])
    : [];
  const hoveredKw = Array.isArray(behavior.hoveredKeywords)
    ? (behavior.hoveredKeywords as string[])
    : [];

  const prompt = getClassificationPrompt({
    pages: navPath,
    timeData: { homepage: behavior.timeOnHomepage || 0 },
    scrollData: { homepage: (behavior.scrollDepth || 0) * 100 },
    clickData: [
      behavior.clickedResume ? 'resume' : null,
      behavior.openedDesignShowcase ? 'design' : null,
      behavior.openedAiIntakeForm ? 'intake' : null,
      ...hoveredKw,
    ].filter((v): v is string => Boolean(v)),
    sequence: navPath,
  });

  const { object } = await generateObjectWithFallback({
    useCase: 'classification',
    schema: PersonaClassificationSchema,
    schemaName: 'persona_classification',
    schemaDescription: 'Visitor persona classification based on anonymized behavior signals',
    prompt,
    temperature: 0.3,
    maxOutputTokens: 256,
  });

  return object;
}

function inferMood(
  behavior: typeof aggregatedBehaviors.$inferSelect
): PersonaClassification['mood'] {
  const navSpeed = behavior.navigationSpeed || 0.5;
  const idleTime = behavior.idleTime || 0;
  const scrollDepth = behavior.scrollDepth || 0;

  if (navSpeed > 0.7 && scrollDepth < 0.3) {
    return 'professional';
  }
  if (idleTime > 60) {
    return 'casual';
  }
  if (scrollDepth > 0.8 && navSpeed < 0.4) {
    return 'focused';
  }
  if (behavior.playedDemosCount && behavior.playedDemosCount > 0) {
    return 'playful';
  }
  return 'exploratory';
}
