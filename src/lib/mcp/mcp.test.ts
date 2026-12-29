import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { AnalyticsSummarySchema } from '@/lib/contracts/cms';

const EXPECTED_TOOL_NAMES = [
  // Profile (2)
  'profile_get',
  'profile_update',
  // About (2)
  'about_get',
  'about_update',
  // Hero (3)
  'hero_list',
  'hero_get',
  'hero_upsert',
  // Projects (5)
  'projects_list',
  'projects_get',
  'projects_create',
  'projects_update',
  'projects_delete',
  // Experience (5)
  'experience_list',
  'experience_get',
  'experience_create',
  'experience_update',
  'experience_delete',
  // Skills (4)
  'skills_list',
  'skills_create',
  'skills_update',
  'skills_delete',
  // Certificates (4)
  'certificates_list',
  'certificates_create',
  'certificates_update',
  'certificates_delete',
  // Case Studies (5)
  'case_studies_list',
  'case_studies_get',
  'case_studies_create',
  'case_studies_update',
  'case_studies_delete',
  // Architecture (5)
  'architecture_list',
  'architecture_get',
  'architecture_create',
  'architecture_update',
  'architecture_delete',
  // Now (4)
  'now_list',
  'now_create',
  'now_update',
  'now_delete',
  // System Automation (5)
  'system_sync_notion',
  'system_revalidate_cache',
  'system_get_analytics',
  'system_health_check',
  'system_get_sync_logs',
] as const;

const DELETE_TOOL_NAMES = [
  'projects_delete',
  'experience_delete',
  'skills_delete',
  'certificates_delete',
  'case_studies_delete',
  'architecture_delete',
  'now_delete',
] as const;

const EXPECTED_RESOURCE_URIS = [
  'portfolio://profile',
  'portfolio://about',
  'portfolio://heroes',
  'portfolio://projects',
  'portfolio://experiences',
  'portfolio://skills',
  'portfolio://certificates',
  'portfolio://case-studies',
  'portfolio://architecture',
  'portfolio://now',
  'portfolio://analytics',
] as const;

const SAMPLE_UUID = '11111111-1111-4111-8111-111111111111';

describe('Portfolio MCP Server Registry & Transports', () => {
  const originalMcpApiKey = process.env.MCP_API_KEY;

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    if (originalMcpApiKey === undefined) {
      delete process.env.MCP_API_KEY;
    } else {
      process.env.MCP_API_KEY = originalMcpApiKey;
    }
    vi.restoreAllMocks();
    vi.doUnmock('@/lib/db');
    vi.doUnmock('@/lib/cms');
    vi.doUnmock('@/lib/notion/projects');
    vi.doUnmock('@/lib/notion/case-studies');
    vi.doUnmock('@/lib/notion/architecture');
    vi.doUnmock('@/lib/notion/now');
  });

  function setupMockCms() {
    const now = new Date('2026-12-12T00:00:00.000Z');
    const revalidateMock = vi.fn().mockResolvedValue({ revalidated: true, paths: ['/'] });

    const cmsMocks = {
      getProfile: vi.fn().mockResolvedValue({
        id: SAMPLE_UUID,
        name: 'Sam Adrian',
        email: 'itsmesamuel.2007@gmail.com',
        bio: 'Builder',
        shortBio: 'Engineer',
        profileImageUrl: null,
        resumeUrl: null,
        socialLinks: {},
        location: 'Chennai, IN',
        available: true,
        updatedAt: now,
      }),
      updateProfile: vi.fn().mockResolvedValue({
        id: SAMPLE_UUID,
        name: 'Sam Adrian Updated',
        email: 'itsmesamuel.2007@gmail.com',
        bio: 'Builder',
        shortBio: 'Engineer',
        profileImageUrl: null,
        resumeUrl: null,
        socialLinks: {},
        location: 'Chennai, IN',
        available: true,
        updatedAt: now,
      }),
      getAbout: vi.fn().mockResolvedValue({
        id: SAMPLE_UUID,
        title: 'About Me',
        content: 'Markdown content',
        highlights: [],
        showTimeline: false,
        updatedAt: now,
      }),
      updateAbout: vi.fn().mockResolvedValue({
        id: SAMPLE_UUID,
        title: 'Updated About',
        content: 'Updated narrative',
        highlights: [],
        showTimeline: true,
        updatedAt: now,
      }),
      getAllHeroContent: vi.fn().mockResolvedValue({
        recruiter: { id: SAMPLE_UUID, persona: 'recruiter', headline: 'H', subheadline: 'S', updatedAt: now },
      }),
      getHeroContent: vi.fn().mockResolvedValue({
        id: SAMPLE_UUID,
        persona: 'engineer',
        headline: 'Code. Architect. Ship.',
        subheadline: 'Systems',
        updatedAt: now,
      }),
      updateHeroContent: vi.fn().mockResolvedValue({
        id: SAMPLE_UUID,
        persona: 'engineer',
        headline: 'New Headline',
        subheadline: 'New Subheadline',
        updatedAt: now,
      }),
      getProjectsFromDB: vi.fn().mockResolvedValue([
        {
          id: SAMPLE_UUID,
          slug: 'alpha-project',
          title: 'Alpha Project',
          description: 'Desc',
          status: 'Done',
          category: 'ai',
          priority: 'high',
          featured: true,
          techStack: ['TypeScript'],
          team: [],
          repositoryUrl: null,
          coverImage: null,
          startDate: null,
          endDate: null,
          progress: 100,
          content: '# Alpha',
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: now,
          updatedAt: now,
        },
      ]),
      addProject: vi.fn().mockResolvedValue({
        id: SAMPLE_UUID,
        slug: 'new-proj',
        title: 'New Proj',
        status: 'Not started',
        createdAt: now,
        updatedAt: now,
      }),
      updateProject: vi.fn().mockResolvedValue({
        id: SAMPLE_UUID,
        slug: 'alpha-project',
        title: 'Alpha Updated',
        status: 'Done',
        featured: true,
        createdAt: now,
        updatedAt: now,
      }),
      deleteProject: vi.fn().mockResolvedValue(true),
      getExperiences: vi.fn().mockResolvedValue([
        {
          id: SAMPLE_UUID,
          slug: 'acme-eng',
          company: 'Acme',
          role: 'Engineer',
          period: '2025-Present',
          location: null,
          startDate: null,
          endDate: null,
          current: true,
          description: '',
          achievements: [],
          techStack: ['TS'],
          teamSize: null,
          featured: false,
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: now,
          updatedAt: now,
        },
      ]),
      addExperience: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, slug: 'exp-1', createdAt: now, updatedAt: now }),
      updateExperience: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, slug: 'exp-1', role: 'Staff', createdAt: now, updatedAt: now }),
      deleteExperience: vi.fn().mockResolvedValue(true),
      getSkills: vi.fn().mockResolvedValue([
        {
          id: SAMPLE_UUID,
          name: 'TypeScript',
          level: 95,
          category: 'backend',
          years: 4,
          icon: null,
          sortOrder: 0,
          source: 'local',
          notionId: null,
          personas: ['global'],
          createdAt: now,
          updatedAt: now,
        },
      ]),
      addSkill: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, name: 'Rust', createdAt: now, updatedAt: now }),
      updateSkill: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, name: 'TypeScript', level: 99, createdAt: now, updatedAt: now }),
      deleteSkill: vi.fn().mockResolvedValue(true),
      getCertificates: vi.fn().mockResolvedValue([
        {
          id: SAMPLE_UUID,
          name: 'AWS SA',
          issuer: 'AWS',
          issueDate: null,
          expiryDate: null,
          credentialId: null,
          credentialUrl: null,
          imageUrl: null,
          skills: [],
          featured: false,
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: now,
          updatedAt: now,
        },
      ]),
      addCertificate: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, name: 'Cert', createdAt: now, updatedAt: now }),
      updateCertificate: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, name: 'Cert Updated', createdAt: now, updatedAt: now }),
      deleteCertificate: vi.fn().mockResolvedValue(true),
      getCaseStudiesFromDB: vi.fn().mockResolvedValue([
        {
          id: SAMPLE_UUID,
          slug: 'cs-one',
          title: 'CS One',
          description: 'Desc',
          client: null,
          industry: 'tech',
          type: 'full-project',
          featured: false,
          coverImage: null,
          pdfUrl: null,
          relatedProjectId: null,
          tags: [],
          date: null,
          content: null,
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: now,
          updatedAt: now,
        },
      ]),
      addCaseStudy: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, slug: 'cs-new', createdAt: now, updatedAt: now }),
      updateCaseStudy: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, slug: 'cs-one', title: 'CS Updated', createdAt: now, updatedAt: now }),
      deleteCaseStudy: vi.fn().mockResolvedValue(true),
      getArchitectureDocsFromDB: vi.fn().mockResolvedValue([
        {
          id: SAMPLE_UUID,
          slug: 'arch-one',
          title: 'Arch One',
          description: 'Desc',
          type: 'system-design',
          featured: false,
          coverImage: null,
          diagramUrl: null,
          techStack: [],
          relatedProjectId: null,
          content: null,
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: now,
          updatedAt: now,
        },
      ]),
      addArchitectureDoc: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, slug: 'arch-new', createdAt: now, updatedAt: now }),
      updateArchitectureDoc: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, slug: 'arch-one', title: 'Arch Updated', createdAt: now, updatedAt: now }),
      deleteArchitectureDoc: vi.fn().mockResolvedValue(true),
      getNowPagesFromDB: vi.fn().mockResolvedValue([
        {
          id: SAMPLE_UUID,
          slug: 'now-one',
          title: 'Now One',
          description: 'Focus',
          status: 'In progress',
          category: 'working-on',
          content: null,
          sortOrder: 0,
          source: 'local',
          notionId: null,
          createdAt: now,
          updatedAt: now,
        },
      ]),
      addNowPage: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, slug: 'now-new', createdAt: now, updatedAt: now }),
      updateNowPage: vi.fn().mockResolvedValue({ id: SAMPLE_UUID, slug: 'now-one', title: 'Now Updated', createdAt: now, updatedAt: now }),
      deleteNowPage: vi.fn().mockResolvedValue(true),
      getAnalyticsSummary: vi.fn().mockResolvedValue({
        totalSessions: 42,
        recentSessionCount: 7,
        windowDays: 30,
        consentCounts: { accepted: 30, declined: 12 },
        personaBreakdown: {
          recruiter: 10,
          engineer: 12,
          designer: 5,
          cto: 4,
          gamer: 3,
          curious: 8,
        },
        unclassifiedCount: 0,
        topHoveredKeywords: [{ keyword: 'typescript', count: 14 }],
        deviceBreakdown: { desktop: 30, mobile: 10, tablet: 2 },
        generatedAt: now.toISOString(),
      }),
      syncLocalCaseStudiesToNotion: vi.fn().mockResolvedValue({ synced: 1, errors: 0 }),
      syncLocalArchitectureToNotion: vi.fn().mockResolvedValue({ synced: 2, errors: 0 }),
      revalidatePortfolioPaths: revalidateMock,
    };

    vi.doMock('@/lib/db', () => ({
      isDatabaseReady: () => true,
      db: {
        execute: vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
        insert: vi.fn(() => ({ values: vi.fn().mockResolvedValue(undefined) })),
        select: vi.fn(() => ({
          from: vi.fn(() => ({
            where: vi.fn(() => ({
              orderBy: vi.fn(() => ({
                limit: vi.fn().mockResolvedValue([
                  {
                    id: SAMPLE_UUID,
                    source: 'mcp',
                    status: 'success',
                    itemsUpdated: 2,
                    details: {},
                    timestamp: now,
                  },
                ]),
              })),
            })),
            orderBy: vi.fn(() => ({
              limit: vi.fn().mockResolvedValue([
                {
                  id: SAMPLE_UUID,
                  source: 'mcp',
                  status: 'success',
                  itemsUpdated: 2,
                  details: {},
                  timestamp: now,
                },
              ]),
            })),
          })),
        })),
      },
    }));

    vi.doMock('@/lib/cms', () => cmsMocks);
    vi.doMock('@/lib/notion/projects', () => ({
      getProjects: vi.fn().mockResolvedValue([]),
      getProjectBySlug: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock('@/lib/notion/case-studies', () => ({
      getCaseStudies: vi.fn().mockResolvedValue([]),
      getCaseStudyBySlug: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock('@/lib/notion/architecture', () => ({
      getArchitectureDocs: vi.fn().mockResolvedValue([]),
      getArchitectureDocBySlug: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock('@/lib/notion/now', () => ({
      getNowPageData: vi.fn().mockResolvedValue({ sections: [], lastUpdated: now.toISOString() }),
    }));

    return { cmsMocks, revalidateMock };
  }

  async function connectInMemoryClient() {
    const { createPortfolioMcpServer } = await import('./server');
    const server = createPortfolioMcpServer();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'vitest-client', version: '1.0.0' });

    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);

    return { server, client };
  }

  it('registers all 44 tools with expected names and MCP annotations and all 11 resources', async () => {
    setupMockCms();
    const { server, client } = await connectInMemoryClient();

    try {
      const toolsResult = await client.listTools();
      const toolMap = new Map(toolsResult.tools.map((t) => [t.name, t]));

      expect(toolsResult.tools).toHaveLength(EXPECTED_TOOL_NAMES.length);
      for (const name of EXPECTED_TOOL_NAMES) {
        expect(toolMap.has(name)).toBe(true);
        const tool = toolMap.get(name)!;
        expect(tool.description?.length).toBeGreaterThan(10);
        expect(tool.annotations).toBeDefined();
      }

      for (const delName of DELETE_TOOL_NAMES) {
        const delTool = toolMap.get(delName)!;
        expect(delTool.annotations?.destructiveHint).toBe(true);
        expect(delTool.annotations?.readOnlyHint).toBe(false);
      }

      expect(toolMap.get('profile_get')?.annotations?.readOnlyHint).toBe(true);
      expect(toolMap.get('system_get_analytics')?.annotations?.readOnlyHint).toBe(true);
      expect(toolMap.get('projects_create')?.annotations?.idempotentHint).toBe(false);

      const resourcesResult = await client.listResources();
      const resourceUris = resourcesResult.resources.map((r) => r.uri);
      expect(resourceUris).toHaveLength(EXPECTED_RESOURCE_URIS.length);
      for (const uri of EXPECTED_RESOURCE_URIS) {
        expect(resourceUris).toContain(uri);
      }
    } finally {
      await client.close();
      await server.close();
    }
  });

  it('offers a read-only token no tool that changes anything', async () => {
    setupMockCms();
    const { createPortfolioMcpServer } = await import('./server');
    const server = createPortfolioMcpServer({ readOnly: true });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'vitest-client', version: '1.0.0' });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    try {
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name)).toContain('projects_list');
      expect(tools.filter((t) => !t.annotations?.readOnlyHint)).toEqual([]);
      const result = await client.callTool({ name: 'projects_delete', arguments: {} }).catch(() => ({ isError: true }));
      expect(result.isError).toBe(true);
    } finally {
      await client.close();
      await server.close();
    }
  });

  it('requires explicit confirm=true on every *_delete tool', async () => {
    const { cmsMocks } = setupMockCms();
    const { server, client } = await connectInMemoryClient();

    try {
      for (const delName of DELETE_TOOL_NAMES) {
        const missingConfirm = await client.callTool({
          name: delName,
          arguments: { id: SAMPLE_UUID },
        });
        expect(missingConfirm.isError).toBe(true);

        const falseConfirm = await client.callTool({
          name: delName,
          arguments: { id: SAMPLE_UUID, confirm: false },
        });
        expect(falseConfirm.isError).toBe(true);
      }

      expect(cmsMocks.deleteProject).not.toHaveBeenCalled();
      expect(cmsMocks.deleteExperience).not.toHaveBeenCalled();
      expect(cmsMocks.deleteSkill).not.toHaveBeenCalled();
      expect(cmsMocks.deleteCertificate).not.toHaveBeenCalled();
      expect(cmsMocks.deleteCaseStudy).not.toHaveBeenCalled();
      expect(cmsMocks.deleteArchitectureDoc).not.toHaveBeenCalled();
      expect(cmsMocks.deleteNowPage).not.toHaveBeenCalled();

      // Confirm=true executes deletion and triggers 'mcp' revalidation
      const validDelete = await client.callTool({
        name: 'projects_delete',
        arguments: { id: SAMPLE_UUID, confirm: true },
      });
      expect(validDelete.isError).toBeFalsy();
      expect(cmsMocks.deleteProject).toHaveBeenCalledWith(SAMPLE_UUID);
      expect(cmsMocks.revalidatePortfolioPaths).toHaveBeenCalledWith(
        ['/', '/projects', '/projects/[slug]', '/now'],
        'mcp'
      );
    } finally {
      await client.close();
      await server.close();
    }
  });

  it('preserves omitted fields on partial updates and revalidates with source "mcp"', async () => {
    const { cmsMocks, revalidateMock } = setupMockCms();
    const { server, client } = await connectInMemoryClient();

    try {
      const updateProj = await client.callTool({
        name: 'projects_update',
        arguments: { id: SAMPLE_UUID, title: 'Only Title Changed' },
      });
      expect(updateProj.isError).toBeFalsy();
      expect(cmsMocks.updateProject).toHaveBeenCalledWith(SAMPLE_UUID, {
        title: 'Only Title Changed',
      });
      expect(revalidateMock).toHaveBeenCalledWith(
        ['/', '/projects', '/projects/alpha-project', '/now'],
        'mcp'
      );

      const updateProfile = await client.callTool({
        name: 'profile_update',
        arguments: { bio: 'New bio only' },
      });
      expect(updateProfile.isError).toBeFalsy();
      expect(cmsMocks.updateProfile).toHaveBeenCalledWith({ bio: 'New bio only' });
      expect(revalidateMock).toHaveBeenCalledWith(['/'], 'mcp');

      const emptyUpdate = await client.callTool({
        name: 'profile_update',
        arguments: {},
      });
      expect(emptyUpdate.isError).toBe(true);
    } finally {
      await client.close();
      await server.close();
    }
  });

  it('returns strictly anonymized analytics with zero PII via system_get_analytics and portfolio://analytics', async () => {
    setupMockCms();
    const { server, client } = await connectInMemoryClient();

    try {
      const analyticsTool = await client.callTool({
        name: 'system_get_analytics',
        arguments: { windowDays: 14 },
      });
      expect(analyticsTool.isError).toBeFalsy();
      const text = (analyticsTool.content as Array<{ text: string }>)[0].text;
      const parsedTool = AnalyticsSummarySchema.safeParse(JSON.parse(text));
      expect(parsedTool.success).toBe(true);
      expect(text).not.toContain('fingerprint');

      const analyticsRes = await client.readResource({ uri: 'portfolio://analytics' });
      const resText = (analyticsRes.contents[0] as { text: string }).text;
      expect(AnalyticsSummarySchema.safeParse(JSON.parse(resText)).success).toBe(true);
      expect(resText).not.toContain('fingerprint');
    } finally {
      await client.close();
      await server.close();
    }
  });

  it('retrieves syncLog entries via system_get_sync_logs and records syncLog on system_sync_notion', async () => {
    setupMockCms();
    const { server, client } = await connectInMemoryClient();

    try {
      const logsTool = await client.callTool({
        name: 'system_get_sync_logs',
        arguments: { source: 'mcp', status: 'success', limit: 10 },
      });
      expect(logsTool.isError).toBeFalsy();
      const logsPayload = JSON.parse(
        (logsTool.content as Array<{ text: string }>)[0].text
      ) as { count: number; logs: Array<{ source: string; status: string }> };
      expect(logsPayload.count).toBe(1);
      expect(logsPayload.logs[0].source).toBe('mcp');
      expect(logsPayload.logs[0].status).toBe('success');

      const syncTool = await client.callTool({
        name: 'system_sync_notion',
        arguments: { revalidate: true },
      });
      expect(syncTool.isError).toBeFalsy();
      const syncPayload = JSON.parse(
        (syncTool.content as Array<{ text: string }>)[0].text
      ) as { caseStudies: { synced: number }; architecture: { synced: number } };
      expect(syncPayload.caseStudies.synced).toBe(1);
      expect(syncPayload.architecture.synced).toBe(2);
    } finally {
      await client.close();
      await server.close();
    }
  });

  it('reads all 11 portfolio://* resources cleanly', async () => {
    setupMockCms();
    const { server, client } = await connectInMemoryClient();

    try {
      for (const uri of EXPECTED_RESOURCE_URIS) {
        const res = await client.readResource({ uri });
        expect(res.contents).toHaveLength(1);
        expect(res.contents[0].mimeType).toBe('application/json');
        expect(() => JSON.parse((res.contents[0] as { text: string }).text)).not.toThrow();
      }
    } finally {
      await client.close();
      await server.close();
    }
  });

  it('enforces Bearer MCP_API_KEY auth and handles stateless Streamable HTTP POST/GET/DELETE/OPTIONS', async () => {
    setupMockCms();
    process.env.MCP_API_KEY = 'super-secret-mcp-key';
    const { POST, GET, DELETE, OPTIONS } = await import('@/app/api/mcp/route');

    // Missing auth -> 401 across POST/GET/DELETE with RFC 9728 WWW-Authenticate
    const unauthPost = await POST(
      new Request('https://samadrian.pro/api/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
      })
    );
    expect(unauthPost.status).toBe(401);
    expect(unauthPost.headers.get('www-authenticate')).toContain(
      'resource_metadata="https://samadrian.pro/.well-known/oauth-protected-resource/api/mcp"'
    );

    const wrongGet = await GET(
      new Request('https://samadrian.pro/api/mcp', {
        method: 'GET',
        headers: { Authorization: 'Bearer wrong-key' },
      })
    );
    expect(wrongGet.status).toBe(401);

    const unauthDelete = await DELETE(
      new Request('https://samadrian.pro/api/mcp', { method: 'DELETE' })
    );
    expect(unauthDelete.status).toBe(401);

    // OPTIONS CORS preflight -> 204
    const optionsRes = await OPTIONS();
    expect(optionsRes.status).toBe(204);
    expect(optionsRes.headers.get('access-control-allow-origin')).toBe('*');
    expect(optionsRes.headers.get('access-control-expose-headers')).toContain('WWW-Authenticate');

    // Also verify primary connector route `/mcp` shares exact handler & RFC 9728 header
    const mcpRoute = await import('@/app/mcp/route');
    const mcpUnauth = await mcpRoute.POST(
      new Request('https://samadrian.pro/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
      })
    );
    expect(mcpUnauth.status).toBe(401);
    expect(mcpUnauth.headers.get('www-authenticate')).toContain(
      'resource_metadata="https://samadrian.pro/.well-known/oauth-protected-resource/mcp"'
    );

    // Authenticated GET -> 405 (stateless server)
    const authGet = await GET(
      new Request('https://samadrian.pro/api/mcp', {
        method: 'GET',
        headers: {
          Authorization: 'Bearer super-secret-mcp-key',
          Accept: 'text/event-stream',
        },
      })
    );
    expect(authGet.status).toBe(405);

    // Authenticated DELETE -> 200
    const authDelete = await DELETE(
      new Request('https://samadrian.pro/api/mcp', {
        method: 'DELETE',
        headers: {
          Authorization: 'Bearer super-secret-mcp-key',
        },
      })
    );
    expect(authDelete.status).toBe(200);

    // Authenticated stateless POST initialize + tools/list + tools/call
    const initRes = await POST(
      new Request('https://samadrian.pro/api/mcp', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer super-secret-mcp-key',
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-11-25',
            capabilities: {},
            clientInfo: { name: 'vitest-http', version: '1.0.0' },
          },
        }),
      })
    );
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as { result: { serverInfo: { name: string } } };
    expect(initJson.result.serverInfo.name).toBe('portfolio-mcp-server');

    const callRes = await POST(
      new Request('https://samadrian.pro/api/mcp', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer super-secret-mcp-key',
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: { name: 'system_get_analytics', arguments: { windowDays: 30 } },
        }),
      })
    );
    expect(callRes.status).toBe(200);
    const callJson = (await callRes.json()) as {
      result: { structuredContent: { totalSessions: number } };
    };
    expect(callJson.result.structuredContent.totalSessions).toBe(42);
  });
});
