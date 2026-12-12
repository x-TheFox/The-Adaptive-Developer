import { NextResponse } from 'next/server';
import { validateApiKey, unauthorizedResponse } from '@/lib/auth/api-key';
import { getProjects } from '@/lib/notion/projects';
import { getArchitectureDocs } from '@/lib/notion/architecture';
import { getCaseStudies } from '@/lib/notion/case-studies';
import { getNowPageData } from '@/lib/notion/now';
import { notion } from '@/lib/notion/client';
import { markdownToNotionBlocks } from '@/lib/notion/adapters';
import { revalidatePortfolioPaths } from '@/lib/cms';
import { db } from '@/lib/db';
import { projects, nowPages, architectureDocs, caseStudies } from '@/lib/db/schema';
import { slugify } from '@/lib/utils';
import { randomUUID } from 'crypto';

type PageType = 'projects' | 'now' | 'architecture' | 'case-studies';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string }> }
) {
  if (!validateApiKey(request)) return unauthorizedResponse();

  const resolvedParams = await params;
  const type = resolvedParams.type as PageType;

  try {
    let data;
    switch (type) {
      case 'projects':
        data = await getProjects();
        break;
      case 'architecture':
        data = await getArchitectureDocs();
        break;
      case 'case-studies':
        data = await getCaseStudies();
        break;
      case 'now':
        data = await getNowPageData();
        break;
      default:
        return NextResponse.json(
          { error: 'Invalid type. Allowed: projects, now, architecture, case-studies' },
          { status: 400 }
        );
    }
    return NextResponse.json({ data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ type: string }> }
) {
  if (!validateApiKey(request)) return unauthorizedResponse();

  const resolvedParams = await params;
  const type = resolvedParams.type as PageType;
  const body = await request.json();

  if (!body?.title || typeof body.title !== 'string') {
    return NextResponse.json({ error: 'title is required' }, { status: 400 });
  }

  const contentTokens = markdownToNotionBlocks(typeof body.content === 'string' ? body.content : '');
  const commonSlug = slugify(typeof body.slug === 'string' && body.slug ? body.slug : body.title, 'page');

  try {
    let databaseId = '';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let props: Record<string, any> = {
      Name: { title: [{ text: { content: body.title } }] },
    };

    if (type === 'projects' || type === 'now') {
      databaseId = process.env.NOTION_PROJECTS_DATABASE_ID || '';
      props = {
        'Project name': { title: [{ text: { content: body.title } }] },
        Slug: { rich_text: [{ text: { content: commonSlug } }] },
        Description: { rich_text: [{ text: { content: body.description || '' } }] },
        Status: { status: { name: body.status || (type === 'now' ? 'In progress' : 'Not started') } },
        Category: { select: { name: body.category || 'Other' } },
        Priority: { select: { name: body.priority || 'medium' } },
      };
    } else if (type === 'architecture') {
      databaseId = process.env.NOTION_ARCHITECTURE_DATABASE_ID || '';
      props['Slug'] = { rich_text: [{ text: { content: commonSlug } }] };
      props['Description'] = { rich_text: [{ text: { content: body.description || '' } }] };
      props['Type'] = { select: { name: body.type || 'system-design' } };
    } else if (type === 'case-studies') {
      databaseId = process.env.NOTION_CASE_STUDIES_DATABASE_ID || '';
      props['Slug'] = { rich_text: [{ text: { content: commonSlug } }] };
      props['Description'] = { rich_text: [{ text: { content: body.description || '' } }] };
      props['Industry'] = { select: { name: body.industry || 'tech' } };
      props['Type'] = { select: { name: body.type || 'full-project' } };
    } else {
      return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    }

    if (!databaseId) {
      throw new Error(`Database ID for ${type} not configured`);
    }

    // 1. Create in Notion
    const notionResponse = await notion.pages.create({
      parent: { database_id: databaseId },
      properties: props,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      children: contentTokens as any,
    });

    const notionId = notionResponse.id;

    // 2. Dual Write to Postgres
    let dbStatus = 'success';
    let dbError: string | null = null;

    try {
      if (type === 'projects') {
        await db
          .insert(projects)
          .values({
            id: randomUUID(),
            slug: commonSlug,
            title: body.title,
            description: body.description,
            status: body.status || 'Not started',
            category: body.category || 'Other',
            content: body.content || '',
            priority: body.priority || 'medium',
            source: 'notion',
            notionId,
          })
          .onConflictDoNothing({ target: projects.slug });
      } else if (type === 'now') {
        await db
          .insert(nowPages)
          .values({
            id: randomUUID(),
            slug: commonSlug,
            title: body.title,
            description: body.description,
            status: body.status || 'In progress',
            category: body.category || 'Other',
            content: body.content || '',
            source: 'notion',
            notionId,
          })
          .onConflictDoNothing({ target: nowPages.slug });
      } else if (type === 'architecture') {
        await db
          .insert(architectureDocs)
          .values({
            id: randomUUID(),
            slug: commonSlug,
            title: body.title,
            description: body.description,
            type: body.type || 'system-design',
            content: body.content || '',
            source: 'notion',
            notionId,
          })
          .onConflictDoNothing({ target: architectureDocs.slug });
      } else if (type === 'case-studies') {
        await db
          .insert(caseStudies)
          .values({
            id: randomUUID(),
            slug: commonSlug,
            title: body.title,
            description: body.description,
            industry: body.industry || 'tech',
            type: body.type || 'full-project',
            content: body.content || '',
            source: 'notion',
            notionId,
          })
          .onConflictDoNothing({ target: caseStudies.slug });
      }
    } catch (e: unknown) {
      console.error('Postgres Sync Failure:', e);
      dbStatus = 'error';
      dbError = e instanceof Error ? e.message : String(e);
    }

    await revalidatePortfolioPaths(['/', `/${type}`, `/${type}/${commonSlug}`], 'manual');

    return NextResponse.json(
      {
        message: `Successfully created ${type} item in Notion`,
        notionId,
        slug: commonSlug,
        dbStatus,
        dbError,
      },
      { status: dbStatus === 'error' ? 207 : 200 }
    );
  } catch (error: unknown) {
    console.error('Notion API/DB error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
