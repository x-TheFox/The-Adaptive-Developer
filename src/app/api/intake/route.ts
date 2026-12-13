import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  generateObjectWithFallback,
  getIntakePrompt,
  isAnyAIProviderConfigured,
} from '@/lib/ai';
import {
  IntakeResponseResultSchema,
  IntakeResultSchema,
  PersonaTypeSchema,
  type IntakeResult,
} from '@/lib/contracts/ai';
import { createDatabasePage, isNotionConfigured } from '@/lib/notion/client';

const IntakeRequestSchema = z.object({
  role: z.string().optional().default(''),
  techStack: z.string().optional().default(''),
  context: z.string().optional().default(''),
  timeline: z.string().optional().default(''),
  team: z.string().optional().default(''),
  notes: z.string().optional().default(''),
  email: z.string().optional().default(''),
  phone: z.string().optional().default(''),
  sessionId: z.string().optional(),
  persona: PersonaTypeSchema.optional(),
  iteration: z.number().int().min(1).max(10).optional().default(1),
  previousQuestions: z.array(z.string()).optional(),
  previousAnswers: z.array(z.string()).optional(),
});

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

    const parsed = IntakeRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid intake request', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      role,
      techStack,
      context,
      timeline,
      team,
      notes,
      email,
      phone,
      persona,
      iteration,
      previousQuestions,
      previousAnswers,
    } = parsed.data;

    if (!role.trim() && !context.trim()) {
      return NextResponse.json(
        { success: false, error: 'Please provide at least a role or project context' },
        { status: 400 }
      );
    }

    if (!isAnyAIProviderConfigured()) {
      return NextResponse.json(
        {
          success: false,
          error: 'No AI provider configured.',
          type: 'response',
          response: getDefaultResponse(),
        },
        { status: 503 }
      );
    }

    const prompt = getIntakePrompt(
      { role, techStack, context, timeline, team, notes },
      persona,
      iteration,
      previousQuestions,
      previousAnswers
    );

    const { object, provider } = await generateObjectWithFallback<IntakeResult>({
      useCase: 'intake',
      schema: IntakeResultSchema,
      schemaName: 'intake_result',
      schemaDescription: 'Either clarifying follow-up questions or a final intake response',
      prompt,
      temperature: 0.5,
      maxOutputTokens: 1024,
    });

    let aiResponse = object;

    // Iteration 2+ must produce a final response rather than additional follow-up questions
    if (iteration > 1 && aiResponse.type === 'questions') {
      const finalPass = await generateObjectWithFallback({
        useCase: 'intake',
        schema: IntakeResponseResultSchema,
        schemaName: 'intake_final_response',
        prompt: `${prompt}\n\nProvide a final response ("type": "response") now without asking further questions.`,
        temperature: 0.5,
        maxOutputTokens: 1024,
      });
      aiResponse = finalPass.object;
    }

    // Persist final intake response to Notion when configured
    if (
      aiResponse.type === 'response' &&
      isNotionConfigured() &&
      process.env.NOTION_INTAKE_DATABASE_ID
    ) {
      try {
        const qAndA =
          previousQuestions && previousAnswers && previousQuestions.length > 0
            ? previousQuestions
                .map((q, i) => `Q: ${q}\nA: ${previousAnswers[i] || 'N/A'}`)
                .join('\n\n')
            : '';

        await createDatabasePage(process.env.NOTION_INTAKE_DATABASE_ID, {
          Title: { title: [{ text: { content: role || 'Intake Submission' } }] },
          Role: { rich_text: [{ text: { content: role || '' } }] },
          'Tech Stack': { rich_text: [{ text: { content: techStack || '' } }] },
          Context: { rich_text: [{ text: { content: (context || '').substring(0, 2000) } }] },
          Timeline: { select: { name: formatTimeline(timeline) } },
          Team: { rich_text: [{ text: { content: team || '' } }] },
          Notes: { rich_text: [{ text: { content: notes || '' } }] },
          'Contact Email': { email: email || null },
          Phone: { rich_text: [{ text: { content: phone || '' } }] },
          'AI Response': {
            rich_text: [{ text: { content: aiResponse.message.substring(0, 2000) } }],
          },
          'Additional Questions Asked and their answers': {
            rich_text: [{ text: { content: qAndA.substring(0, 2000) } }],
          },
        });
      } catch (notionError) {
        console.error('Failed to save to Notion:', notionError);
      }
    }

    return NextResponse.json({
      success: true,
      type: aiResponse.type,
      questions: aiResponse.type === 'questions' ? aiResponse.questions : undefined,
      response: aiResponse.type === 'response' ? aiResponse.message : undefined,
      provider,
    });
  } catch (error) {
    console.error('Intake error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to process your request. Please try again.',
        type: 'response',
        response: getDefaultResponse(),
      },
      { status: 500 }
    );
  }
}

function formatTimeline(timeline: string): string {
  const mapping: Record<string, string> = {
    urgent: 'Urgent',
    '1-2-weeks': '1-2 Weeks',
    '1-month': 'Within a Month',
    flexible: 'Flexible',
    exploring: 'Exploring',
  };
  return mapping[timeline] || timeline || 'Not Specified';
}

function getDefaultResponse(): string {
  return `Thank you for your interest! I appreciate you taking the time to share details about your opportunity.

Based on what you've shared, I'd love to learn more about your project. Here are a few follow-up questions:

1. What specific challenges are you hoping to solve with this role?
2. What does success look like for this position in the first 3-6 months?
3. What's the team's current tech stack and development workflow?

Feel free to reach out directly via email to continue the conversation. I typically respond within 24 hours and am happy to schedule a call to discuss further.`;
}
