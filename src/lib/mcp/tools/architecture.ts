import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ArchitectureDocInputSchema } from '@/lib/contracts/cms';
import {
  getArchitectureDocsFromDB,
  addArchitectureDoc,
  updateArchitectureDoc,
  deleteArchitectureDoc,
  revalidatePortfolioPaths,
} from '@/lib/cms';
import { getArchitectureDocs, getArchitectureDocBySlug } from '@/lib/notion/architecture';
import {
  ConfirmDeleteInputSchema,
  EXTERNAL_CREATE_ANNOTATIONS,
  EXTERNAL_DELETE_ANNOTATIONS,
  EXTERNAL_UPDATE_ANNOTATIONS,
  IdOrSlugInputSchema,
  PaginationInputShape,
  READ_ONLY_ANNOTATIONS,
  createPatchSchema,
  ensureDatabaseReady,
  formatToolCatchError,
  paginateItems,
  pickDefinedPatchFields,
  toolError,
  toolSuccess,
} from '../helpers';

const ArchitectureListInputSchema = z.object({
  type: z
    .enum(['system-design', 'infrastructure', 'api-design', 'data-model', 'methodology'])
    .optional()
    .describe('Filter by architecture document type'),
  featured: z.boolean().optional().describe('Filter by featured flag'),
  includeMerged: z
    .boolean()
    .default(false)
    .describe('When true, merges Postgres + Notion architecture docs via getArchitectureDocs()'),
  ...PaginationInputShape,
});

const ArchitectureUpdateInputSchema = createPatchSchema(ArchitectureDocInputSchema).extend({
  id: z.uuid('Valid Architecture Doc UUID is required').describe('UUID of the architecture doc to update'),
});

export function registerArchitectureTools(server: McpServer): void {
  server.registerTool(
    'architecture_list',
    {
      title: 'List Architecture Documents',
      description:
        'List architecture documents from Postgres CMS, or set includeMerged=true to merge Postgres and published Notion architecture docs.',
      inputSchema: ArchitectureListInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ type, featured, includeMerged, limit, offset }) => {
      try {
        if (includeMerged) {
          let merged = await getArchitectureDocs();
          if (type) merged = merged.filter((doc) => doc.type === type);
          if (featured !== undefined) {
            merged = merged.filter((doc) => Boolean(doc.featured) === featured);
          }
          return toolSuccess({
            source: 'merged',
            ...paginateItems(merged, limit, offset),
          });
        }

        let items = await getArchitectureDocsFromDB();
        if (type) items = items.filter((doc) => doc.type === type);
        if (featured !== undefined) {
          items = items.filter((doc) => Boolean(doc.featured) === featured);
        }

        return toolSuccess({
          source: 'postgres',
          ...paginateItems(items, limit, offset),
        });
      } catch (error) {
        return formatToolCatchError('list architecture docs', error);
      }
    }
  );

  server.registerTool(
    'architecture_get',
    {
      title: 'Get Architecture Document',
      description:
        'Retrieve a single architecture document by Postgres UUID (`id`) or URL `slug` (falls back to Notion when querying by slug).',
      inputSchema: IdOrSlugInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ id, slug }) => {
      try {
        if (!id && !slug) {
          return toolError(
            'Provide either `id` (UUID) or `slug` to retrieve an architecture document.'
          );
        }

        const dbItems = await getArchitectureDocsFromDB();
        if (id) {
          const match = dbItems.find((item) => item.id === id);
          if (!match) {
            return toolError(`Architecture doc with id '${id}' was not found in Postgres.`);
          }
          return toolSuccess({ source: 'postgres', architectureDoc: match });
        }

        const localBySlug = dbItems.find((item) => item.slug === slug);
        if (localBySlug) {
          return toolSuccess({ source: 'postgres', architectureDoc: localBySlug });
        }

        const notionBySlug = await getArchitectureDocBySlug(slug!);
        if (!notionBySlug) {
          return toolError(`Architecture doc with slug '${slug}' was not found.`);
        }

        return toolSuccess({ source: 'notion', architectureDoc: notionBySlug });
      } catch (error) {
        return formatToolCatchError('fetch architecture doc', error);
      }
    }
  );

  server.registerTool(
    'architecture_create',
    {
      title: 'Create Architecture Document',
      description:
        'Create a new architecture doc in Postgres CMS (and sync to Notion if configured), then revalidate architecture routes.',
      inputSchema: ArchitectureDocInputSchema,
      annotations: EXTERNAL_CREATE_ANNOTATIONS,
    },
    async (input) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const created = await addArchitectureDoc({
          ...input,
          source: 'local',
          notionId: null,
        });

        if (!created) {
          return toolError(
            `Failed to create architecture doc '${input.slug}'. Ensure the slug is unique.`
          );
        }

        const revalidation = await revalidatePortfolioPaths(
          ['/', '/architecture', `/architecture/${created.slug}`],
          'mcp'
        );

        return toolSuccess({
          architectureDoc: created,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('create architecture doc', error);
      }
    }
  );

  server.registerTool(
    'architecture_update',
    {
      title: 'Update Architecture Document',
      description:
        'Partially update an architecture doc by UUID (`id`), preserving omitted fields (and syncing to Notion if linked), then revalidate routes.',
      inputSchema: ArchitectureUpdateInputSchema,
      annotations: EXTERNAL_UPDATE_ANNOTATIONS,
    },
    async ({ id, ...rest }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const patch = pickDefinedPatchFields(rest as Record<string, unknown>);
        if (!patch.ok) return patch.error;

        const updated = await updateArchitectureDoc(id, patch.data);
        if (!updated) {
          return toolError(`Architecture doc '${id}' was not found or update failed.`);
        }

        const revalidation = await revalidatePortfolioPaths(
          ['/', '/architecture', `/architecture/${updated.slug}`],
          'mcp'
        );

        return toolSuccess({
          architectureDoc: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('update architecture doc', error);
      }
    }
  );

  server.registerTool(
    'architecture_delete',
    {
      title: 'Delete Architecture Document',
      description:
        'Permanently delete an architecture doc from Postgres CMS (and archive in Notion if synced), then revalidate routes. Requires explicit `confirm: true`.',
      inputSchema: ConfirmDeleteInputSchema,
      annotations: EXTERNAL_DELETE_ANNOTATIONS,
    },
    async ({ id }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const existing = (await getArchitectureDocsFromDB()).find((doc) => doc.id === id);
        if (!existing) {
          return toolError(`Architecture doc '${id}' was not found.`);
        }

        const deleted = await deleteArchitectureDoc(id);
        if (!deleted) {
          return toolError(`Failed to delete architecture doc '${id}'.`);
        }

        const revalidation = await revalidatePortfolioPaths(
          ['/', '/architecture', '/architecture/[slug]'],
          'mcp'
        );

        return toolSuccess({
          deleted: true,
          id,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('delete architecture doc', error);
      }
    }
  );
}
