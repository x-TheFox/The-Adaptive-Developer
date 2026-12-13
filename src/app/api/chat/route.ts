import { NextRequest, NextResponse } from 'next/server';
import {
  convertToModelMessages,
  pruneMessages,
  stepCountIs,
  tool,
} from 'ai';
import { z } from 'zod';
import {
  isAnyAIProviderConfigured,
  isGeminiConfigured,
  streamAIText,
} from '@/lib/ai';
import { buildContextualPrompt, getChatSystemPrompt } from '@/lib/ai/prompts';
import { getExperiences, getProfile, getSkills } from '@/lib/cms';
import { getProjects } from '@/lib/notion/projects';
import { ChatRequestSchema } from '@/lib/contracts/ai';

function extractGithubUsername(url: string | undefined): string {
  if (!url) return 'X-TheFox';
  const match = url.match(/github\.com\/([^/?#]+)/);
  return match ? match[1] : 'X-TheFox';
}

function normalizeRepoTarget(
  rawRepoName: string,
  defaultOwner: string
): { owner: string; repo: string } | null {
  const trimmed = rawRepoName.trim().replace(/\.git$/i, '');
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/github\.com\/([^/?#]+)\/([^/?#]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }

  const slashParts = trimmed.split('/').filter(Boolean);
  if (slashParts.length === 2) {
    return { owner: slashParts[0], repo: slashParts[1] };
  }

  const cleanRepo = slashParts[slashParts.length - 1]?.replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanRepo) return null;

  return { owner: defaultOwner, repo: cleanRepo };
}

async function fetchProjectCode(
  repoName: string,
  githubUsername: string
): Promise<string> {
  const target = normalizeRepoTarget(repoName, githubUsername);
  if (!target) {
    return `Invalid repository name "${repoName}".`;
  }

  try {
    const url = `https://gitingest.com/api/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}`;
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      return `Could not fetch repository "${target.owner}/${target.repo}" (status ${response.status}). It may not exist or may be private.`;
    }

    const data = (await response.json()) as {
      summary?: string;
      tree?: string;
      content?: string;
    };

    const rawSummary = data.summary || 'No summary available';
    const rawTree = data.tree || 'No tree available';
    const rawContent = data.content || '';
    const contentToSummarize = `Repository: ${target.owner}/${target.repo}\nSummary: ${rawSummary}\nFile Tree:\n${rawTree}\n\nContent:\n${rawContent}`;

    if (isGeminiConfigured()) {
      try {
        const { summarizeWithGemini } = await import('@/lib/ai/gemini');
        const summary = await summarizeWithGemini(contentToSummarize);
        if (summary && !summary.startsWith('Error:')) {
          return summary;
        }
      } catch (err) {
        console.error('Gemini summarization failed, using raw repository context:', err);
      }
    }

    const truncatedTree = rawTree.slice(0, 2500);
    const truncatedContent = rawContent.slice(0, 3500);
    return `Repository: ${target.owner}/${target.repo}\nSummary: ${rawSummary}\n\nFile Tree:\n${truncatedTree}${truncatedContent ? `\n\nExcerpt:\n${truncatedContent}` : ''}`;
  } catch (error) {
    console.error('Gitingest fetch error:', error);
    return `Error fetching repository "${target.owner}/${target.repo}": ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

export async function POST(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_CHAT_ENABLED !== 'true') {
    return NextResponse.json(
      { error: 'Chat API temporarily disabled' },
      { status: 503 }
    );
  }

  if (!isAnyAIProviderConfigured()) {
    return NextResponse.json(
      { error: 'AI chat service is not configured' },
      { status: 503 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid chat request', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const { messages, persona, navigationHistory } = parsed.data;

    const [skills, projects, profile, experiences] = await Promise.all([
      getSkills(),
      getProjects(),
      getProfile(),
      getExperiences(),
    ]);

    const githubUsername = extractGithubUsername(
      (profile.socialLinks as { github?: string } | null)?.github
    );

    const contextPrompt = buildContextualPrompt(persona, navigationHistory, {
      skills,
      projects,
      githubUsername,
      experiences,
      profile,
    });
    const personaPrompt = getChatSystemPrompt(persona, navigationHistory);
    const fullSystemPrompt = `${personaPrompt}\n\n${contextPrompt}`;

    const tools = {
      fetch_project_code: tool({
        description:
          'Fetch detailed code structure, file contents, and implementation details for a specific project repository. Use this when the visitor asks about code, implementation details, architecture, or specific features of a project.',
        inputSchema: z.object({
          repo_name: z
            .string()
            .trim()
            .min(1)
            .describe('The repository name (not the full URL). For example: "portfolio" or "The-Adaptive-Developer"'),
        }),
        execute: async ({ repo_name }) => {
          return fetchProjectCode(repo_name, githubUsername);
        },
      }),
    };

    const recentMessages = messages.slice(-24);
    const modelMessages = await convertToModelMessages(recentMessages, {
      tools,
      ignoreIncompleteToolCalls: true,
    });

    const prunedMessages = pruneMessages({
      messages: modelMessages,
      reasoning: 'before-last-message',
      toolCalls: 'before-last-2-messages',
      emptyMessages: 'remove',
    });

    const { result } = streamAIText({
      useCase: 'chat',
      system: fullSystemPrompt,
      messages: prunedMessages,
      tools,
      stopWhen: stepCountIs(4),
      temperature: 0.7,
      maxOutputTokens: 1024,
      onError: ({ error }) => {
        console.error('Chat stream error:', error);
      },
    });

    return result.toUIMessageStreamResponse({
      onError: () => 'Chat stream failed. Please try again.',
    });
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json(
      { error: 'Chat failed. Please try again.' },
      { status: 500 }
    );
  }
}
