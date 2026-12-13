import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  AnalyticsSummarySchema,
  ExperienceInputSchema,
  ProjectInputSchema,
} from '@/lib/contracts/cms';
import { parsePartialUpdate } from './route-helpers';

describe('parsePartialUpdate', () => {
  it('validates provided fields without injecting schema defaults for omitted fields', () => {
    const partialSchema = ProjectInputSchema.partial();
    const res = parsePartialUpdate(partialSchema, { title: 'Updated Title' });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data).toEqual({ title: 'Updated Title' });
      expect('featured' in res.data).toBe(false);
      expect('status' in res.data).toBe(false);
    }
  });

  it('rejects empty updates or invalid fields', () => {
    const partialSchema = ProjectInputSchema.partial();
    const emptyRes = parsePartialUpdate(partialSchema, { unknownKey: 'ignored' });
    expect(emptyRes.ok).toBe(false);

    const invalidRes = parsePartialUpdate(partialSchema, { progress: 999 });
    expect(invalidRes.ok).toBe(false);
  });
});

describe('getAnalyticsSummary', () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('@/lib/db');
  });

  it('computes anonymized AnalyticsSummary conforming to AnalyticsSummarySchema', async () => {
    vi.resetModules();
    const now = new Date();
    const oldDate = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);

    const sessionRows = [
      { persona: 'engineer', deviceType: 'desktop', consentGiven: true, lastSeen: now, createdAt: now },
      { persona: 'recruiter', deviceType: 'mobile', consentGiven: true, lastSeen: now, createdAt: now },
      { persona: null, deviceType: 'tablet', consentGiven: false, lastSeen: oldDate, createdAt: oldDate },
    ];
    const behaviorRows = [
      { hoveredKeywords: ['TypeScript', 'Next.js', 'typescript'] },
      { hoveredKeywords: ['WebGL', 'Next.js'] },
    ];

    let callIndex = 0;
    const selectMock = vi.fn(() => ({
      from: vi.fn().mockImplementation(() => {
        const idx = callIndex++;
        return Promise.resolve(idx === 0 ? sessionRows : behaviorRows);
      }),
    }));

    vi.doMock('@/lib/db', () => ({
      isDatabaseReady: () => true,
      db: { select: selectMock },
    }));

    const { getAnalyticsSummary } = await import('./index');
    const summary = await getAnalyticsSummary(30);

    const parsed = AnalyticsSummarySchema.safeParse(summary);
    expect(parsed.success).toBe(true);
    expect(summary.totalSessions).toBe(3);
    expect(summary.recentSessionCount).toBe(2);
    expect(summary.consentCounts).toEqual({ accepted: 2, declined: 1 });
    expect(summary.personaBreakdown.engineer).toBe(1);
    expect(summary.personaBreakdown.recruiter).toBe(1);
    expect(summary.unclassifiedCount).toBe(1);
    expect(summary.deviceBreakdown).toEqual({ desktop: 1, mobile: 1, tablet: 1 });
    expect(summary.topHoveredKeywords[0]).toEqual({ keyword: 'next.js', count: 2 });
    expect(summary.topHoveredKeywords[1]).toEqual({ keyword: 'typescript', count: 2 });
    expect(JSON.stringify(summary)).not.toContain('fingerprint');
  });
});

describe('projects & now Postgres+Notion merge', () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('@/lib/cms');
    vi.doUnmock('@/lib/notion/client');
  });

  it('overrides Notion project on slug match and parses Postgres markdown content in getProjectBySlug', async () => {
    vi.resetModules();
    const now = new Date('2026-12-01T00:00:00.000Z');

    vi.doMock('@/lib/cms', () => ({
      getProjectsFromDB: vi.fn().mockResolvedValue([
        {
          id: 'pg-1',
          slug: 'shared-slug',
          title: 'Postgres Override Title',
          description: 'From Postgres',
          status: 'Done',
          category: 'ai',
          priority: 'high',
          featured: true,
          techStack: ['Next.js', 'Drizzle'],
          team: [],
          repositoryUrl: 'https://github.com/X-TheFox/override',
          coverImage: null,
          startDate: null,
          endDate: null,
          progress: 100,
          content: '# Architecture\n\nPostgres markdown body',
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: now,
          updatedAt: now,
        },
      ]),
    }));

    vi.doMock('@/lib/notion/client', () => ({
      queryDatabase: vi.fn().mockResolvedValue([
        {
          id: 'notion-1',
          created_time: '2026-11-01T00:00:00.000Z',
          last_edited_time: '2026-11-02T00:00:00.000Z',
          properties: {
            Slug: { rich_text: [{ plain_text: 'shared-slug' }] },
            'Project name': { title: [{ plain_text: 'Notion Original Title' }] },
            Description: { rich_text: [{ plain_text: 'From Notion' }] },
            'Tech Stack': { multi_select: [] },
            Category: { select: { name: 'Web' } },
            Featured: { checkbox: false },
            Status: { status: { name: 'Done' } },
            Team: { multi_select: [] },
          },
        },
        {
          id: 'notion-2',
          created_time: '2026-11-01T00:00:00.000Z',
          last_edited_time: '2026-11-02T00:00:00.000Z',
          properties: {
            Slug: { rich_text: [{ plain_text: 'notion-only' }] },
            'Project name': { title: [{ plain_text: 'Notion Only Project' }] },
            Description: { rich_text: [{ plain_text: 'Only in Notion' }] },
            'Tech Stack': { multi_select: [{ name: 'Three.js' }] },
            Category: { select: { name: 'Game' } },
            Featured: { checkbox: false },
            Status: { status: { name: 'Done' } },
            Team: { multi_select: [] },
          },
        },
      ]),
      getPageBlocks: vi.fn().mockResolvedValue([]),
      extractPlainText: (arr: Array<{ plain_text: string }>) => arr.map((x) => x.plain_text).join(''),
    }));

    process.env.NOTION_PROJECTS_DATABASE_ID = 'mock-db-id';
    const { getProjects, getProjectBySlug } = await import('@/lib/notion/projects');

    const merged = await getProjects();
    expect(merged).toHaveLength(2);
    const overridden = merged.find((p) => p.slug === 'shared-slug');
    expect(overridden?.title).toBe('Postgres Override Title');
    expect(overridden?.category).toBe('ai');
    expect(merged.find((p) => p.slug === 'notion-only')?.title).toBe('Notion Only Project');

    const bySlug = await getProjectBySlug('shared-slug');
    expect(bySlug?.content?.map((b) => b.type)).toEqual(['heading_1', 'paragraph']);
    expect(bySlug?.content?.[1].content).toBe('Postgres markdown body');
  });

  it('merges Postgres now_pages over in-progress projects in getNowPageData', async () => {
    vi.resetModules();
    const nowDate = new Date('2026-12-05T00:00:00.000Z');

    vi.doMock('@/lib/cms', () => ({
      getProjectsFromDB: vi.fn().mockResolvedValue([
        {
          id: 'proj-pg-1',
          slug: 'active-proj',
          title: 'Project In Progress',
          description: 'Old proj description',
          status: 'In progress',
          category: 'ai',
          priority: 'high',
          featured: false,
          techStack: ['TS'],
          team: [],
          repositoryUrl: null,
          coverImage: null,
          startDate: null,
          endDate: null,
          progress: 40,
          content: null,
          sortOrder: 1,
          source: 'local',
          notionId: null,
          createdAt: nowDate,
          updatedAt: nowDate,
        },
      ]),
      getNowPagesFromDB: vi.fn().mockResolvedValue([
        {
          id: 'now-1',
          slug: 'active-proj',
          title: 'Postgres Now Override',
          description: 'Overridden description',
          status: 'In progress',
          category: 'learning',
          content: '## Focus\n\nDeep work',
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: nowDate,
          updatedAt: nowDate,
        },
        {
          id: 'now-2',
          slug: 'draft-now',
          title: 'Draft Now Item',
          description: 'Should be filtered out',
          status: 'Not started',
          category: 'goals',
          content: null,
          sortOrder: 2,
          source: 'local',
          notionId: null,
          createdAt: nowDate,
          updatedAt: nowDate,
        },
      ]),
    }));

    vi.doMock('@/lib/notion/client', () => ({
      queryDatabase: vi.fn().mockResolvedValue([]),
      getPageBlocks: vi.fn().mockResolvedValue([]),
      extractPlainText: (arr: Array<{ plain_text: string }>) => arr.map((x) => x.plain_text).join(''),
    }));

    process.env.NOTION_PROJECTS_DATABASE_ID = 'mock-db-id';
    const { getNowPageData } = await import('@/lib/notion/now');
    const data = await getNowPageData();

    expect(data.sections).toHaveLength(1);
    expect(data.sections[0].title).toBe('Postgres Now Override');
    expect(data.sections[0].type).toBe('learning');
    expect(data.sections[0].blocks?.map((b) => b.type)).toEqual(['heading_2', 'paragraph']);
  });
});

describe('experiences CMS CRUD & schema + case-studies/architecture loaders', () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('@/lib/db');
    vi.doUnmock('@/lib/cms');
    vi.doUnmock('@/lib/notion/client');
  });

  it('validates ExperienceInputSchema and executes getExperiences / addExperience / updateExperience / deleteExperience', async () => {
    vi.resetModules();
    const parsedExp = ExperienceInputSchema.safeParse({
      company: 'Acme Systems',
      role: 'Staff Engineer',
      period: '2024 – Present',
      current: true,
      achievements: ['Cut P99 latency by 45%'],
      techStack: ['TypeScript', 'Postgres'],
      teamSize: 8,
    });
    expect(parsedExp.success).toBe(true);

    const now = new Date('2026-12-10T00:00:00.000Z');
    const expRow = {
      id: 'exp-1',
      slug: 'acme-systems-staff-engineer-2024-present',
      company: 'Acme Systems',
      role: 'Staff Engineer',
      period: '2024 – Present',
      location: 'Remote',
      startDate: '2024-01',
      endDate: null,
      current: true,
      description: 'Core platform architecture',
      achievements: ['Cut P99 latency by 45%'],
      techStack: ['TypeScript', 'Postgres'],
      teamSize: 8,
      featured: true,
      sortOrder: 0,
      source: 'local',
      notionId: null,
      createdAt: now,
      updatedAt: now,
    };

    let selectCount = 0;
    const dbMock = {
      select: vi.fn(() => {
        const idx = selectCount++;
        if (idx === 0) {
          // getExperiences
          return {
            from: vi.fn(() => ({
              orderBy: vi.fn().mockResolvedValue([expRow]),
            })),
          };
        }
        // resolveUniqueExperienceSlug collision check -> simulate existing slug collision
        return {
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue([{ id: 'existing-id' }]),
            })),
          })),
        };
      }),
      insert: vi.fn(() => ({
        values: vi.fn((vals: Record<string, unknown>) => ({
          returning: vi.fn().mockResolvedValue([{ ...expRow, slug: vals.slug }]),
        })),
      })),
      update: vi.fn(() => ({
        set: vi.fn(() => ({
          where: vi.fn(() => ({
            returning: vi.fn().mockResolvedValue([{ ...expRow, role: 'Principal Engineer' }]),
          })),
        })),
      })),
      delete: vi.fn(() => ({
        where: vi.fn(() => ({
          returning: vi.fn().mockResolvedValue([{ id: 'exp-1' }]),
        })),
      })),
    };

    vi.doMock('@/lib/db', () => ({
      isDatabaseReady: () => true,
      db: dbMock,
    }));

    const { getExperiences, addExperience, updateExperience, deleteExperience } = await import('./index');
    const list = await getExperiences();
    expect(list).toHaveLength(1);
    expect(list[0].company).toBe('Acme Systems');

    const created = await addExperience({
      company: 'Acme Systems',
      role: 'Staff Engineer',
      period: '2024 – Present',
      location: 'Remote',
      startDate: '2024-01',
      endDate: null,
      current: true,
      description: 'Core platform architecture',
      achievements: ['Cut P99 latency by 45%'],
      techStack: ['TypeScript', 'Postgres'],
      teamSize: 8,
      featured: true,
      sortOrder: 0,
      source: 'local',
      notionId: null,
    });
    expect(created?.slug).toMatch(/^acme-systems-staff-engineer-2024-present-[a-f0-9]{6}$/);

    const updated = await updateExperience('exp-1', { role: 'Principal Engineer' });
    expect(updated?.role).toBe('Principal Engineer');

    const removed = await deleteExperience('exp-1');
    expect(removed).toBe(true);
  });

  it('merges Postgres over Notion for case-studies & architecture loaders', async () => {
    vi.resetModules();
    const now = new Date('2026-12-01T00:00:00.000Z');

    vi.doMock('@/lib/cms', () => ({
      getCaseStudiesFromDB: vi.fn().mockResolvedValue([
        {
          id: 'cs-pg',
          slug: 'shared-cs',
          title: 'PG Case Study Override',
          description: 'PG desc',
          client: 'Acme',
          industry: 'tech',
          type: 'system-design',
          featured: true,
          coverImage: null,
          pdfUrl: null,
          relatedProjectId: null,
          tags: ['Next.js'],
          date: '2026-11',
          content: '# Overview\n\nPostgres body',
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: now,
          updatedAt: now,
        },
      ]),
      getArchitectureDocsFromDB: vi.fn().mockResolvedValue([
        {
          id: 'arch-pg',
          slug: 'shared-arch',
          title: 'PG Architecture Override',
          description: 'PG arch desc',
          type: 'infrastructure',
          featured: true,
          coverImage: null,
          diagramUrl: null,
          techStack: ['Drizzle', 'Neon'],
          relatedProjectId: null,
          content: '## Topology\n\nEdge routing',
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: now,
          updatedAt: now,
        },
      ]),
    }));

    vi.doMock('@/lib/notion/client', () => ({
      queryDatabase: vi.fn().mockImplementation((dbId: string) => {
        if (dbId === 'cs-db') {
          return Promise.resolve([
            {
              id: 'n-cs-1',
              created_time: '2026-10-01T00:00:00.000Z',
              last_edited_time: '2026-10-02T00:00:00.000Z',
              properties: {
                Slug: { rich_text: [{ plain_text: 'shared-cs' }] },
                Name: { title: [{ plain_text: 'Notion CS Old' }] },
                Description: { rich_text: [{ plain_text: 'Old' }] },
                Industry: { select: { name: 'Tech' } },
                Type: { select: { name: 'System Design' } },
                Featured: { checkbox: false },
                Tags: { multi_select: [] },
              },
            },
          ]);
        }
        return Promise.resolve([
          {
            id: 'n-arch-1',
            created_time: '2026-10-01T00:00:00.000Z',
            last_edited_time: '2026-10-02T00:00:00.000Z',
            properties: {
              Slug: { rich_text: [{ plain_text: 'shared-arch' }] },
              Name: { title: [{ plain_text: 'Notion Arch Old' }] },
              Description: { rich_text: [{ plain_text: 'Old' }] },
              Type: { select: { name: 'Infrastructure' } },
              Featured: { checkbox: false },
              'Tech Stack': { multi_select: [] },
            },
          },
        ]);
      }),
      getPageBlocks: vi.fn().mockResolvedValue([]),
      extractPlainText: (arr: Array<{ plain_text: string }>) => arr.map((x) => x.plain_text).join(''),
    }));

    process.env.NOTION_CASE_STUDIES_DATABASE_ID = 'cs-db';
    process.env.NOTION_ARCHITECTURE_DATABASE_ID = 'arch-db';

    const { getCaseStudies, getCaseStudyBySlug } = await import('@/lib/notion/case-studies');
    const { getArchitectureDocs, getArchitectureDocBySlug } = await import('@/lib/notion/architecture');

    const studies = await getCaseStudies();
    expect(studies).toHaveLength(1);
    expect(studies[0].title).toBe('PG Case Study Override');
    const studyDetail = await getCaseStudyBySlug('shared-cs');
    expect(studyDetail?.content?.[0].type).toBe('heading_1');

    const docs = await getArchitectureDocs();
    expect(docs).toHaveLength(1);
    expect(docs[0].title).toBe('PG Architecture Override');
    const docDetail = await getArchitectureDocBySlug('shared-arch');
    expect(docDetail?.content?.[0].type).toBe('heading_2');
  });
});
