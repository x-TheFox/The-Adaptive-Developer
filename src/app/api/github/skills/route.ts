import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { validateSession } from '@/lib/auth/admin';
import {
  generateObjectWithFallback,
  isAnyAIProviderConfigured,
} from '@/lib/ai';
import {
  ExtractedSkillSchema,
  type ExtractedSkill,
} from '@/lib/contracts/ai';

const GITHUB_API = 'https://api.github.com';

interface GitHubRepo {
  name: string;
  description: string | null;
  language: string | null;
  languages_url: string;
  topics: string[];
  stargazers_count: number;
  fork: boolean;
  archived: boolean;
}

interface LanguageStats {
  [language: string]: number;
}

const ExtractedSkillsPayloadSchema = z.object({
  skills: z.array(ExtractedSkillSchema).max(20),
});

const ImportSkillsBodySchema = z.object({
  skills: z.array(ExtractedSkillSchema).min(1, 'At least one skill is required'),
});

const TECH_CATEGORIES: Record<string, ExtractedSkill['category']> = {
  typescript: 'language',
  javascript: 'language',
  python: 'language',
  rust: 'language',
  go: 'language',
  java: 'language',
  'c++': 'language',
  'c#': 'language',
  ruby: 'language',
  php: 'language',
  swift: 'language',
  kotlin: 'language',
  scala: 'language',
  shell: 'language',
  bash: 'language',
  react: 'frontend',
  vue: 'frontend',
  angular: 'frontend',
  svelte: 'frontend',
  'next.js': 'frontend',
  nextjs: 'frontend',
  nuxt: 'frontend',
  tailwindcss: 'frontend',
  tailwind: 'frontend',
  css: 'frontend',
  html: 'frontend',
  sass: 'frontend',
  scss: 'frontend',
  'node.js': 'backend',
  nodejs: 'backend',
  express: 'backend',
  fastify: 'backend',
  nestjs: 'backend',
  django: 'backend',
  flask: 'backend',
  fastapi: 'backend',
  rails: 'backend',
  spring: 'backend',
  graphql: 'backend',
  postgresql: 'database',
  postgres: 'database',
  mysql: 'database',
  mongodb: 'database',
  redis: 'database',
  sqlite: 'database',
  prisma: 'database',
  drizzle: 'database',
  docker: 'devops',
  kubernetes: 'devops',
  aws: 'devops',
  gcp: 'devops',
  azure: 'devops',
  vercel: 'devops',
  netlify: 'devops',
  terraform: 'devops',
  'github-actions': 'devops',
  'ci/cd': 'devops',
  git: 'tool',
  webpack: 'tool',
  vite: 'tool',
  eslint: 'tool',
  jest: 'tool',
  vitest: 'tool',
  playwright: 'tool',
  cypress: 'tool',
};

function normalizeName(name: string): string {
  const normalized = name.toLowerCase().trim();
  const mappings: Record<string, string> = {
    typescript: 'TypeScript',
    javascript: 'JavaScript',
    python: 'Python',
    go: 'Go',
    rust: 'Rust',
    java: 'Java',
    'c++': 'C++',
    'c#': 'C#',
    ruby: 'Ruby',
    php: 'PHP',
    swift: 'Swift',
    kotlin: 'Kotlin',
    shell: 'Shell',
    html: 'HTML',
    css: 'CSS',
    scss: 'SCSS',
    sass: 'Sass',
    vue: 'Vue.js',
    react: 'React',
    angular: 'Angular',
    svelte: 'Svelte',
    nextjs: 'Next.js',
    'next.js': 'Next.js',
    nuxt: 'Nuxt.js',
    nodejs: 'Node.js',
    'node.js': 'Node.js',
    express: 'Express',
    fastify: 'Fastify',
    nestjs: 'NestJS',
    django: 'Django',
    flask: 'Flask',
    fastapi: 'FastAPI',
    rails: 'Rails',
    spring: 'Spring',
    graphql: 'GraphQL',
    postgresql: 'PostgreSQL',
    postgres: 'PostgreSQL',
    mysql: 'MySQL',
    mongodb: 'MongoDB',
    redis: 'Redis',
    sqlite: 'SQLite',
    prisma: 'Prisma',
    drizzle: 'Drizzle',
    docker: 'Docker',
    kubernetes: 'Kubernetes',
    aws: 'AWS',
    gcp: 'GCP',
    azure: 'Azure',
    vercel: 'Vercel',
    terraform: 'Terraform',
    tailwindcss: 'Tailwind CSS',
    tailwind: 'Tailwind CSS',
    git: 'Git',
    webpack: 'Webpack',
    vite: 'Vite',
    eslint: 'ESLint',
    jest: 'Jest',
    vitest: 'Vitest',
    playwright: 'Playwright',
    cypress: 'Cypress',
  };

  return mappings[normalized] || name.trim();
}

function getCategory(name: string): ExtractedSkill['category'] {
  return TECH_CATEGORIES[name.toLowerCase().trim()] || 'other';
}

function calculateLevel(
  bytes: number,
  maxBytes: number,
  repoCount: number,
  totalRepos: number
): number {
  const byteScore = (bytes / maxBytes) * 60;
  const coverageScore = (repoCount / Math.max(totalRepos, 1)) * 40;
  return Math.min(100, Math.round(byteScore + coverageScore));
}

async function fetchGitHubData(
  username: string,
  token?: string
): Promise<{
  repos: GitHubRepo[];
  languageStats: LanguageStats;
  topics: Set<string>;
  descriptions: string[];
}> {
  const headers: HeadersInit = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'Portfolio-Skills-Sync',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const repos: GitHubRepo[] = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const response = await fetch(
      `${GITHUB_API}/users/${encodeURIComponent(username)}/repos?per_page=${perPage}&page=${page}&sort=updated`,
      { headers }
    );

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error(`GitHub user '${username}' not found`);
      }
      if (response.status === 403) {
        throw new Error('GitHub API rate limit exceeded. Try adding a GitHub token.');
      }
      throw new Error(`GitHub API error: ${response.status}`);
    }

    const data: GitHubRepo[] = await response.json();
    if (data.length === 0) break;

    repos.push(...data);
    if (data.length < perPage) break;
    page++;
  }

  const activeRepos = repos.filter((r) => !r.fork && !r.archived);
  const languageStats: LanguageStats = {};

  const batchSize = 10;
  for (let i = 0; i < activeRepos.length; i += batchSize) {
    const batch = activeRepos.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (repo) => {
        try {
          const langResponse = await fetch(repo.languages_url, { headers });
          if (langResponse.ok) {
            return (await langResponse.json()) as LanguageStats;
          }
        } catch {
          // Ignore individual repo language errors
        }
        return {} as LanguageStats;
      })
    );

    results.forEach((langs) => {
      Object.entries(langs).forEach(([lang, bytes]) => {
        languageStats[lang] = (languageStats[lang] || 0) + bytes;
      });
    });
  }

  const topics = new Set<string>();
  const descriptions: string[] = [];

  activeRepos.forEach((repo) => {
    repo.topics?.forEach((topic) => topics.add(topic));
    if (repo.description) {
      descriptions.push(repo.description);
    }
  });

  return { repos: activeRepos, languageStats, topics, descriptions };
}

async function extractSkillsWithAI(
  languageStats: LanguageStats,
  topics: Set<string>,
  descriptions: string[]
): Promise<ExtractedSkill[]> {
  const skills: ExtractedSkill[] = [];
  const maxBytes = Math.max(...Object.values(languageStats), 1);
  const totalLanguages = Object.keys(languageStats).length;

  Object.entries(languageStats)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 20)
    .forEach(([lang, bytes]) => {
      const name = normalizeName(lang);
      const level = calculateLevel(bytes, maxBytes, 1, totalLanguages);

      if (level >= 10) {
        skills.push(
          ExtractedSkillSchema.parse({
            name,
            level,
            category: getCategory(lang),
            source: 'github',
            confidence: Math.min(100, level + 20),
          })
        );
      }
    });

  const genericTopics = ['portfolio', 'website', 'project', 'app', 'application', 'web'];
  topics.forEach((topic) => {
    const name = normalizeName(topic);
    const category = getCategory(topic);

    if (
      skills.some((s) => s.name.toLowerCase() === name.toLowerCase()) ||
      genericTopics.includes(topic.toLowerCase())
    ) {
      return;
    }

    if (category !== 'other') {
      skills.push(
        ExtractedSkillSchema.parse({
          name,
          level: 60,
          category,
          source: 'github',
          confidence: 70,
        })
      );
    }
  });

  if (isAnyAIProviderConfigured() && descriptions.length > 0) {
    try {
      const prompt = `Analyze these GitHub repository descriptions and extract specific technologies, frameworks, libraries, databases, and developer tools mentioned. Exclude generic terms like "app", "website", or "project".

Descriptions:
${descriptions.slice(0, 20).join('\n')}

Return JSON matching:
{
  "skills": [
    {
      "name": "Next.js",
      "level": 60,
      "category": "frontend",
      "source": "ai",
      "confidence": 75
    }
  ]
}
Valid categories: frontend, backend, database, devops, language, tool, other.`;

      const { object } = await generateObjectWithFallback({
        useCase: 'skills',
        schema: ExtractedSkillsPayloadSchema,
        schemaName: 'extracted_github_skills',
        schemaDescription: 'Technology skills extracted from GitHub repository descriptions',
        prompt,
        temperature: 0.2,
        maxOutputTokens: 600,
      });

      for (const candidate of object.skills) {
        const normalizedName = normalizeName(candidate.name);
        if (skills.some((s) => s.name.toLowerCase() === normalizedName.toLowerCase())) {
          continue;
        }
        const resolvedCategory =
          candidate.category !== 'other'
            ? candidate.category
            : getCategory(normalizedName);

        skills.push(
          ExtractedSkillSchema.parse({
            name: normalizedName,
            level: Math.round(candidate.level || 50),
            category: resolvedCategory,
            source: 'github',
            confidence: Math.round(candidate.confidence || 65),
          })
        );
      }
    } catch (error) {
      console.error('AI skill extraction failed:', error);
    }
  }

  return skills.sort((a, b) => b.level - a.level);
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await validateSession(cookieStore);

    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const username = request.nextUrl.searchParams.get('username')?.trim();

    if (!username) {
      return NextResponse.json(
        { success: false, error: 'GitHub username is required' },
        { status: 400 }
      );
    }

    const token = process.env.GITHUB_ACCESS_TOKEN;
    const { languageStats, topics, descriptions } = await fetchGitHubData(username, token);
    const skills = await extractSkillsWithAI(languageStats, topics, descriptions);

    return NextResponse.json({
      success: true,
      skills,
      stats: {
        languagesFound: Object.keys(languageStats).length,
        topicsFound: topics.size,
        descriptionsAnalyzed: descriptions.length,
      },
    });
  } catch (error) {
    console.error('GitHub skills sync error:', error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : 'Failed to sync GitHub skills',
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = await validateSession(cookieStore);

    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body' },
        { status: 400 }
      );
    }

    const parsed = ImportSkillsBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Valid skills array is required',
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { getSkills, addSkill } = await import('@/lib/cms');
    const { db, isDatabaseReady } = await import('@/lib/db');
    const { skills: skillsTable } = await import('@/lib/db/schema');
    const { eq } = await import('drizzle-orm');

    if (!isDatabaseReady()) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 500 }
      );
    }

    const existingSkills = await getSkills();
    let imported = 0;
    let updated = 0;
    let skipped = 0;

    for (const skill of parsed.data.skills) {
      const existing = existingSkills.find(
        (s) => s.name.toLowerCase() === skill.name.toLowerCase()
      );

      if (existing) {
        if (existing.source === 'github' && skill.level > (existing.level ?? 0)) {
          await db
            .update(skillsTable)
            .set({ level: skill.level, updatedAt: new Date() })
            .where(eq(skillsTable.id, existing.id));
          updated++;
        } else {
          skipped++;
        }
      } else {
        await addSkill({
          name: skill.name,
          level: skill.level,
          category: skill.category,
          years: null,
          icon: null,
          sortOrder: 0,
          source: 'github',
          notionId: null,
          personas: ['global'],
        });
        imported++;
      }
    }

    return NextResponse.json({
      success: true,
      imported,
      updated,
      skipped,
    });
  } catch (error) {
    console.error('GitHub skills import error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to import skills' },
      { status: 500 }
    );
  }
}
