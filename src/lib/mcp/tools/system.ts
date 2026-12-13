import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db, isDatabaseReady } from '@/lib/db';
import { syncLog } from '@/lib/db/schema';
import { AnalyticsSummarySchema } from '@/lib/contracts/cms';
import {
  getAnalyticsSummary,
  revalidatePortfolioPaths,
  syncLocalArchitectureToNotion,
  syncLocalCaseStudiesToNotion,
} from '@/lib/cms';
import { isNotionConfigured } from '@/lib/notion/client';
import {
  EXTERNAL_READ_ANNOTATIONS,
  EXTERNAL_UPDATE_ANNOTATIONS,
  READ_ONLY_ANNOTATIONS,
  formatToolCatchError,
  toolError,
  toolSuccess,
} from '../helpers';

const SyncNotionInputSchema = z.object({
  revalidate: z
    .boolean()
    .default(true)
    .describe('Revalidate portfolio ISR routes after syncing local records to Notion'),
});

const RevalidateCacheInputSchema = z.object({
  paths: z
    .array(z.string().trim().startsWith('/', 'Paths must start with /'))
    .optional()
    .describe(
      'Optional list of portfolio paths to revalidate (defaults to all public portfolio routes)'
    ),
});

const GetAnalyticsInputSchema = z.object({
  windowDays: z
    .number()
    .int()
    .min(1)
    .max(365)
    .default(30)
    .describe('Rolling window in days for recent session counts (1-365, default: 30)'),
});

const HealthCheckInputSchema = z.object({
  probeExternal: z
    .boolean()
    .default(false)
    .describe(
      'When true, performs a live Notion database reachability probe if NOTION_API_KEY and NOTION_PROJECTS_DATABASE_ID are configured'
    ),
});

const GetSyncLogsInputSchema = z.object({
  source: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .optional()
    .describe("Filter sync logs by source (e.g. 'mcp', 'cms', 'notion-webhook', 'manual')"),
  status: z.enum(['success', 'error']).optional().describe('Filter sync logs by status'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe('Maximum number of sync log entries to return (1-100, default: 20)'),
});

export function registerSystemTools(server: McpServer): void {
  server.registerTool(
    'system_sync_notion',
    {
      title: 'Sync Local CMS to Notion',
      description:
        'Push unsynced local case studies and architecture docs to Notion, optionally revalidate portfolio ISR paths, and record the sync in `syncLog`.',
      inputSchema: SyncNotionInputSchema,
      annotations: EXTERNAL_UPDATE_ANNOTATIONS,
    },
    async ({ revalidate }) => {
      try {
        const [caseStudies, architecture] = await Promise.all([
          syncLocalCaseStudiesToNotion(),
          syncLocalArchitectureToNotion(),
        ]);

        const totalErrors = caseStudies.errors + architecture.errors;
        const totalSynced = caseStudies.synced + architecture.synced;

        let revalidation: { revalidated: boolean; paths: string[] } | null = null;
        if (revalidate) {
          revalidation = await revalidatePortfolioPaths(undefined, 'mcp');
        }

        if (isDatabaseReady()) {
          try {
            await db.insert(syncLog).values({
              source: 'mcp',
              status: totalErrors > 0 ? 'error' : 'success',
              itemsUpdated: totalSynced,
              details: {
                action: 'system_sync_notion',
                caseStudies,
                architecture,
                revalidated: revalidation?.revalidated ?? false,
                timestamp: new Date().toISOString(),
              },
            });
          } catch (logError) {
            console.error('Failed to record system_sync_notion log:', logError);
          }
        }

        return toolSuccess({
          caseStudies,
          architecture,
          revalidation,
          notionConfigured: {
            apiKey: !!process.env.NOTION_API_KEY,
            caseStudiesDb: !!process.env.NOTION_CASE_STUDIES_DATABASE_ID,
            architectureDb: !!process.env.NOTION_ARCHITECTURE_DATABASE_ID,
          },
        });
      } catch (error) {
        return formatToolCatchError('sync local CMS records to Notion', error);
      }
    }
  );

  server.registerTool(
    'system_revalidate_cache',
    {
      title: 'Revalidate Portfolio Cache',
      description:
        "Revalidate Next.js ISR portfolio paths via `revalidatePortfolioPaths(paths, 'mcp')` (uses `revalidatePath` inside Next.js runtime or HTTP fallback from CLI stdio) and logs to `syncLog`.",
      inputSchema: RevalidateCacheInputSchema,
      annotations: EXTERNAL_UPDATE_ANNOTATIONS,
    },
    async ({ paths }) => {
      try {
        const result = await revalidatePortfolioPaths(paths, 'mcp');
        return toolSuccess({
          ...result,
          source: 'mcp',
        });
      } catch (error) {
        return formatToolCatchError('revalidate portfolio cache', error);
      }
    }
  );

  server.registerTool(
    'system_get_analytics',
    {
      title: 'Get Anonymized Portfolio Analytics',
      description:
        'Return strictly anonymized aggregate visitor persona and behavior counts (sessions, consent split, 6-persona distribution, top hovered keywords, device breakdown). Contains zero PII or fingerprint hashes.',
      inputSchema: GetAnalyticsInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ windowDays }) => {
      try {
        const rawSummary = await getAnalyticsSummary(windowDays);
        const validated = AnalyticsSummarySchema.parse(rawSummary);
        return toolSuccess(validated as unknown as Record<string, unknown>);
      } catch (error) {
        return formatToolCatchError('fetch anonymized analytics summary', error);
      }
    }
  );

  server.registerTool(
    'system_health_check',
    {
      title: 'Portfolio System Health Check',
      description:
        'Check Neon Postgres connectivity and report safe environment configuration booleans (never exposes secret values). Optionally probes Notion API connectivity.',
      inputSchema: HealthCheckInputSchema,
      annotations: EXTERNAL_READ_ANNOTATIONS,
    },
    async ({ probeExternal }) => {
      try {
        const dbStart = Date.now();
        let dbStatus: {
          status: 'healthy' | 'down' | 'not-configured';
          latencyMs?: number;
          error?: string;
        };

        if (!isDatabaseReady()) {
          dbStatus = { status: 'not-configured', error: 'DATABASE_URL not set' };
        } else {
          try {
            await db.execute(sql`SELECT 1`);
            dbStatus = { status: 'healthy', latencyMs: Date.now() - dbStart };
          } catch (error) {
            dbStatus = {
              status: 'down',
              latencyMs: Date.now() - dbStart,
              error: error instanceof Error ? error.message : String(error),
            };
          }
        }

        let notionStatus:
          | { status: 'healthy' | 'degraded' | 'down' | 'not-configured' | 'skipped'; latencyMs?: number; error?: string }
          = { status: 'skipped' };

        if (probeExternal) {
          const notionStart = Date.now();
          if (!isNotionConfigured()) {
            notionStatus = {
              status: !process.env.NOTION_API_KEY ? 'not-configured' : 'degraded',
              error: !process.env.NOTION_API_KEY
                ? 'NOTION_API_KEY not set'
                : 'NOTION_PROJECTS_DATABASE_ID not set',
            };
          } else {
            try {
              const { Client } = await import('@notionhq/client');
              const notion = new Client({ auth: process.env.NOTION_API_KEY });
              await notion.databases.retrieve({
                database_id: process.env.NOTION_PROJECTS_DATABASE_ID!,
              });
              notionStatus = { status: 'healthy', latencyMs: Date.now() - notionStart };
            } catch (error) {
              notionStatus = {
                status: 'down',
                latencyMs: Date.now() - notionStart,
                error: error instanceof Error ? error.message : String(error),
              };
            }
          }
        }

        const overall =
          dbStatus.status === 'down'
            ? 'down'
            : dbStatus.status === 'not-configured' || notionStatus.status === 'down'
              ? 'degraded'
              : 'healthy';

        return toolSuccess({
          overall,
          timestamp: new Date().toISOString(),
          runtime: process.env.NEXT_RUNTIME ? 'next-runtime' : 'node-cli',
          services: {
            database: dbStatus,
            notion: notionStatus,
          },
          configured: {
            database: !!process.env.DATABASE_URL,
            notion: !!process.env.NOTION_API_KEY && !!process.env.NOTION_PROJECTS_DATABASE_ID,
            notionCaseStudiesDb: !!process.env.NOTION_CASE_STUDIES_DATABASE_ID,
            notionArchitectureDb: !!process.env.NOTION_ARCHITECTURE_DATABASE_ID,
            groq: !!process.env.GROQ_API_KEY,
            openrouter: !!process.env.OPENROUTER_API_KEY,
            gemini: !!process.env.GENAI_API_KEY,
            uploadthing: !!process.env.UPLOADTHING_TOKEN,
            adminSecret: !!process.env.ADMIN_SECRET,
            mcpApiKey: !!process.env.MCP_API_KEY,
            cronSecret: !!process.env.CRON_SECRET,
            revalidationSecret: !!process.env.REVALIDATION_SECRET,
          },
        });
      } catch (error) {
        return formatToolCatchError('run system health check', error);
      }
    }
  );

  server.registerTool(
    'system_get_sync_logs',
    {
      title: 'Get CMS & MCP Sync Logs',
      description:
        'Retrieve recent `syncLog` entries ordered newest first, with optional filtering by `source` (mcp, cms, notion-webhook, manual) and `status`.',
      inputSchema: GetSyncLogsInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ source, status, limit }) => {
      try {
        if (!isDatabaseReady()) {
          return toolError(
            'Database is not configured. Ensure DATABASE_URL is set before querying sync logs.'
          );
        }

        const conditions = [];
        if (source) {
          conditions.push(eq(syncLog.source, source));
        }
        if (status) {
          conditions.push(eq(syncLog.status, status));
        }

        const baseQuery = db.select().from(syncLog);
        const filteredQuery =
          conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery;

        const logs = await filteredQuery
          .orderBy(desc(syncLog.timestamp))
          .limit(limit);

        return toolSuccess({
          count: logs.length,
          logs,
        });
      } catch (error) {
        return formatToolCatchError('fetch sync logs', error);
      }
    }
  );
}
