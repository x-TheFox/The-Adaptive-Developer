import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { generateText, tool } from 'ai';
import { z } from 'zod';
import { validateSession } from '@/lib/auth/admin';
import {
  generateTextWithFallback,
  getGroqModel,
  getOpenRouterModel,
  GROQ_MODELS,
  isAnyAIProviderConfigured,
  isGroqConfigured,
  isOpenRouterConfigured,
  OPENROUTER_MODELS,
} from '@/lib/ai';
import { buildContextualPrompt } from '@/lib/ai/prompts';
import { getProfile, getSkills } from '@/lib/cms';
import { getProjects } from '@/lib/notion/projects';
import { PersonaTypeSchema } from '@/lib/contracts/ai';

interface TestResult {
  name: string;
  status: 'pass' | 'fail' | 'skip';
  latency?: number;
  error?: string;
  details?: Record<string, unknown>;
}

interface ChatHealthResponse {
  overall: 'pass' | 'fail' | 'partial';
  timestamp: string;
  tests: TestResult[];
  summary: {
    passed: number;
    failed: number;
    skipped: number;
  };
}

const ChatTestBodySchema = z.object({
  message: z.string().trim().min(1, 'Message required'),
  persona: PersonaTypeSchema.optional().default('curious'),
});

const PING_SYSTEM =
  'You are a helpful assistant. Respond with exactly "HEALTH_CHECK_OK" and nothing else.';

async function testGroqCompletion(): Promise<TestResult> {
  if (!isGroqConfigured()) {
    return {
      name: 'Groq Completion',
      status: 'skip',
      error: 'GROQ_API_KEY not configured',
    };
  }

  const start = Date.now();
  try {
    const result = await generateText({
      model: getGroqModel(GROQ_MODELS.FAST),
      system: PING_SYSTEM,
      prompt: 'Health check ping',
      temperature: 0,
      maxOutputTokens: 256,
      providerOptions: { groq: { reasoningEffort: 'low' } },
    });

    const isValid = result.text.includes('HEALTH_CHECK_OK');

    return {
      name: 'Groq Completion',
      status: isValid ? 'pass' : 'fail',
      latency: Date.now() - start,
      details: {
        model: GROQ_MODELS.FAST,
        response: result.text.substring(0, 100),
        tokensUsed: result.usage?.totalTokens,
      },
      error: isValid ? undefined : 'Unexpected response format',
    };
  } catch (error) {
    return {
      name: 'Groq Completion',
      status: 'fail',
      latency: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function testGroqToolCalling(): Promise<TestResult> {
  if (!isGroqConfigured()) {
    return {
      name: 'Groq Tool Calling',
      status: 'skip',
      error: 'GROQ_API_KEY not configured',
    };
  }

  const start = Date.now();
  try {
    const result = await generateText({
      model: getGroqModel(GROQ_MODELS.BALANCED),
      system: 'You must use the health_check_tool to respond. Call it with status "ok".',
      prompt: 'Run health check',
      tools: {
        health_check_tool: tool({
          description:
            'A test tool that returns a health check status. Call this tool to verify tool calling works.',
          inputSchema: z.object({
            status: z.string().describe('The status to return'),
          }),
        }),
      },
      toolChoice: { type: 'tool', toolName: 'health_check_tool' },
      temperature: 0,
      maxOutputTokens: 256,
      providerOptions: { groq: { reasoningEffort: 'low' } },
    });

    const firstToolCall = result.toolCalls?.[0];
    const hasToolCall = Boolean(firstToolCall);
    const correctToolName = firstToolCall?.toolName === 'health_check_tool';

    return {
      name: 'Groq Tool Calling',
      status: hasToolCall && correctToolName ? 'pass' : 'fail',
      latency: Date.now() - start,
      details: {
        model: GROQ_MODELS.BALANCED,
        toolCallReceived: hasToolCall,
        toolName: firstToolCall?.toolName,
        input: firstToolCall?.input,
      },
      error: hasToolCall ? undefined : 'No tool call received',
    };
  } catch (error) {
    return {
      name: 'Groq Tool Calling',
      status: 'fail',
      latency: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function testOpenRouterCompletion(): Promise<TestResult> {
  if (!isOpenRouterConfigured()) {
    return {
      name: 'OpenRouter Completion',
      status: 'skip',
      error: 'OPENROUTER_API_KEY not configured',
    };
  }

  const start = Date.now();
  try {
    const result = await generateText({
      model: getOpenRouterModel(OPENROUTER_MODELS.FREE_CHAT),
      system: PING_SYSTEM,
      prompt: 'Health check ping',
      temperature: 0,
      maxOutputTokens: 256,
    });

    const isValid = result.text.includes('HEALTH_CHECK_OK');

    return {
      name: 'OpenRouter Completion',
      status: isValid ? 'pass' : 'fail',
      latency: Date.now() - start,
      details: {
        model: OPENROUTER_MODELS.FREE_CHAT,
        response: result.text.substring(0, 100),
        tokensUsed: result.usage?.totalTokens,
      },
      error: isValid ? undefined : 'Unexpected response format',
    };
  } catch (error) {
    return {
      name: 'OpenRouter Completion',
      status: 'fail',
      latency: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function testDataFetching(): Promise<TestResult> {
  const start = Date.now();
  try {
    const [skills, projects, profile] = await Promise.all([
      getSkills(),
      getProjects(),
      getProfile(),
    ]);

    const hasSkills = skills.length > 0;
    const hasProjects = projects.length > 0;
    const hasProfile = Boolean(profile.name);

    return {
      name: 'Context Data Fetching',
      status: hasSkills || hasProjects || hasProfile ? 'pass' : 'fail',
      latency: Date.now() - start,
      details: {
        skillsCount: skills.length,
        projectsCount: projects.length,
        profileName: profile.name,
        githubUrl: (profile.socialLinks as { github?: string } | null)?.github,
        projectsWithGithub: projects.filter((p) => p.githubUrl).length,
      },
      error: !hasSkills && !hasProjects && !hasProfile ? 'No data available' : undefined,
    };
  } catch (error) {
    return {
      name: 'Context Data Fetching',
      status: 'fail',
      latency: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function testContextPromptBuilding(): Promise<TestResult> {
  const start = Date.now();
  try {
    const [skills, projects, profile] = await Promise.all([
      getSkills(),
      getProjects(),
      getProfile(),
    ]);

    const githubUrl = (profile.socialLinks as { github?: string } | null)?.github;
    const githubUsername = githubUrl?.match(/github\.com\/([^/?#]+)/)?.[1] || 'test-user';

    const contextPrompt = buildContextualPrompt('curious', [], {
      skills,
      projects,
      githubUsername,
    });

    const hasSkillsSection = contextPrompt.includes('Skills & Proficiency');
    const hasProjectsSection = contextPrompt.includes('Projects Portfolio');
    const hasToolInstructions = contextPrompt.includes('fetch_project_code');
    const hasRules = contextPrompt.includes('CRITICAL RULES');

    const promptLength = contextPrompt.length;
    const estimatedTokens = Math.ceil(promptLength / 4);

    return {
      name: 'Context Prompt Building',
      status:
        hasSkillsSection && hasProjectsSection && hasToolInstructions && hasRules
          ? 'pass'
          : 'fail',
      latency: Date.now() - start,
      details: {
        promptLength,
        estimatedTokens,
        hasSkillsSection,
        hasProjectsSection,
        hasToolInstructions,
        hasRules,
      },
    };
  } catch (error) {
    return {
      name: 'Context Prompt Building',
      status: 'fail',
      latency: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function testGitingestAPI(): Promise<TestResult> {
  const start = Date.now();
  try {
    const response = await fetch('https://gitingest.com/api/octocat/Hello-World', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return {
        name: 'Gitingest API',
        status: 'fail',
        latency: Date.now() - start,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const data = await response.json();
    const hasSummary = Boolean(data.summary);
    const hasTree = Boolean(data.tree);
    const hasContent = Boolean(data.content);

    return {
      name: 'Gitingest API',
      status: hasSummary || hasTree || hasContent ? 'pass' : 'fail',
      latency: Date.now() - start,
      details: {
        hasSummary,
        hasTree,
        hasContent,
        summaryPreview: data.summary?.substring(0, 100),
      },
    };
  } catch (error) {
    return {
      name: 'Gitingest API',
      status: 'fail',
      latency: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function testEndToEndChat(): Promise<TestResult> {
  if (!isAnyAIProviderConfigured()) {
    return {
      name: 'End-to-End Chat',
      status: 'skip',
      error: 'No AI provider configured',
    };
  }

  const start = Date.now();
  try {
    const [skills, projects, profile] = await Promise.all([
      getSkills(),
      getProjects(),
      getProfile(),
    ]);

    const githubUrl = (profile.socialLinks as { github?: string } | null)?.github;
    const githubUsername = githubUrl?.match(/github\.com\/([^/?#]+)/)?.[1] || 'X-TheFox';

    const contextPrompt = buildContextualPrompt('curious', [], {
      skills,
      projects,
      githubUsername,
    });

    const { text, provider, modelId, usage } = await generateTextWithFallback({
      useCase: 'chat',
      system: `You are a portfolio assistant. ${contextPrompt}\n\nRespond with a brief greeting that mentions at least one skill from the list.`,
      prompt: 'Hello!',
      temperature: 0.3,
      maxOutputTokens: 350,
    });

    return {
      name: 'End-to-End Chat',
      status: text.length > 10 ? 'pass' : 'fail',
      latency: Date.now() - start,
      details: {
        provider,
        model: modelId,
        responseLength: text.length,
        responsePreview: text.substring(0, 200),
        tokensUsed: usage.totalTokens,
      },
    };
  } catch (error) {
    return {
      name: 'End-to-End Chat',
      status: 'fail',
      latency: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const session = await validateSession(cookieStore);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const quick = request.nextUrl.searchParams.get('quick') === 'true';

  try {
    const tests = quick
      ? await Promise.all([testGroqCompletion(), testDataFetching()])
      : await Promise.all([
          testGroqCompletion(),
          testGroqToolCalling(),
          testOpenRouterCompletion(),
          testDataFetching(),
          testContextPromptBuilding(),
          testGitingestAPI(),
          testEndToEndChat(),
        ]);

    const passed = tests.filter((t) => t.status === 'pass').length;
    const failed = tests.filter((t) => t.status === 'fail').length;
    const skipped = tests.filter((t) => t.status === 'skip').length;

    const overall = failed === 0 ? 'pass' : passed > 0 ? 'partial' : 'fail';

    const response: ChatHealthResponse = {
      overall,
      timestamp: new Date().toISOString(),
      tests,
      summary: { passed, failed, skipped },
    };

    return NextResponse.json(response, {
      status: overall === 'fail' ? 503 : 200,
    });
  } catch (error) {
    console.error('Chat health check error:', error);
    return NextResponse.json(
      {
        overall: 'fail',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error',
        tests: [],
        summary: { passed: 0, failed: 1, skipped: 0 },
      },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const session = await validateSession(cookieStore);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isAnyAIProviderConfigured()) {
    return NextResponse.json(
      { error: 'AI provider not configured' },
      { status: 503 }
    );
  }

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = ChatTestBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Message required', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { message, persona } = parsed.data;
    const start = Date.now();

    const [skills, projects, profile] = await Promise.all([
      getSkills(),
      getProjects(),
      getProfile(),
    ]);

    const githubUrl = (profile.socialLinks as { github?: string } | null)?.github;
    const githubUsername = githubUrl?.match(/github\.com\/([^/?#]+)/)?.[1] || 'X-TheFox';

    const contextPrompt = buildContextualPrompt(persona, [], {
      skills,
      projects,
      githubUsername,
    });

    const { text, provider, modelId, usage } = await generateTextWithFallback({
      useCase: 'chat',
      system: `You are a helpful portfolio assistant.\n\n${contextPrompt}`,
      prompt: message,
      temperature: 0.7,
      maxOutputTokens: 500,
    });

    return NextResponse.json({
      status: 'success',
      latency: Date.now() - start,
      provider,
      model: modelId,
      response: text,
      context: {
        skillsCount: skills.length,
        projectsCount: projects.length,
        persona,
      },
      usage,
    });
  } catch (error) {
    console.error('Chat test error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
