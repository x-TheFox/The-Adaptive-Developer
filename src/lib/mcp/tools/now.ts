import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { NowPageInputSchema } from '@/lib/contracts/cms';
import {
  getNowPagesFromDB,
  addNowPage,
  updateNowPage,
  deleteNowPage,
  revalidatePortfolioPaths,
} from '@/lib/cms';
import { getNowPageData } from '@/lib/notion/now';
import {
  ConfirmDeleteInputSchema,
  CREATE_ANNOTATIONS,
  EXTERNAL_DELETE_ANNOTATIONS,
  PaginationInputShape,
  READ_ONLY_ANNOTATIONS,
  UPDATE_ANNOTATIONS,
  createPatchSchema,
  ensureDatabaseReady,
  formatToolCatchError,
  paginateItems,
  pickDefinedPatchFields,
  toolError,
  toolSuccess,
} from '../helpers';

const NowListInputSchema = z.object({
  status: z
    .enum(['Not started', 'In progress', 'Done'])
    .optional()
    .describe('Filter Now page entries by status'),
  category: z.string().trim().optional().describe('Filter Now page entries by category'),
  includeMerged: z
    .boolean()
    .default(false)
    .describe('When true, returns the merged live /now page sections including in-progress projects'),
  ...PaginationInputShape,
});

const NowUpdateInputSchema = createPatchSchema(NowPageInputSchema).extend({
  id: z.uuid('Valid Now Page UUID is required').describe('UUID of the Now page item to update'),
});

export function registerNowTools(server: McpServer): void {
  server.registerTool(
    'now_list',
    {
      title: 'List Now Page Entries',
      description:
        'List `/now` page entries from Postgres CMS, or set includeMerged=true to retrieve the live merged `/now` view (now_pages + in-progress projects).',
      inputSchema: NowListInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ status, category, includeMerged, limit, offset }) => {
      try {
        if (includeMerged) {
          const live = await getNowPageData();
          return toolSuccess({
            source: 'merged',
            lastUpdated: live.lastUpdated,
            ...paginateItems(live.sections, limit, offset),
          });
        }

        let items = await getNowPagesFromDB();
        if (status) {
          items = items.filter((item) => item.status === status);
        }
        if (category) {
          items = items.filter(
            (item) => (item.category ?? '').toLowerCase() === category.toLowerCase()
          );
        }

        return toolSuccess({
          source: 'postgres',
          ...paginateItems(items, limit, offset),
        });
      } catch (error) {
        return formatToolCatchError('list now page entries', error);
      }
    }
  );

  server.registerTool(
    'now_create',
    {
      title: 'Create Now Page Entry',
      description:
        'Create a new `/now` page item in Postgres CMS (slug, title, description, status, category, markdown content, sortOrder) and revalidate `/now`.',
      inputSchema: NowPageInputSchema,
      annotations: CREATE_ANNOTATIONS,
    },
    async (input) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const created = await addNowPage({
          ...input,
          source: 'local',
          notionId: null,
        });

        if (!created) {
          return toolError(
            `Failed to create now page entry '${input.slug}'. Ensure the slug is unique.`
          );
        }

        const revalidation = await revalidatePortfolioPaths(['/now', '/'], 'mcp');
        return toolSuccess({
          nowPage: created,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('create now page entry', error);
      }
    }
  );

  server.registerTool(
    'now_update',
    {
      title: 'Update Now Page Entry',
      description:
        'Partially update a `/now` page item by UUID (`id`), preserving omitted fields, and revalidate `/now`.',
      inputSchema: NowUpdateInputSchema,
      annotations: UPDATE_ANNOTATIONS,
    },
    async ({ id, ...rest }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const patch = pickDefinedPatchFields(rest as Record<string, unknown>);
        if (!patch.ok) return patch.error;

        const updated = await updateNowPage(id, patch.data);
        if (!updated) {
          return toolError(`Now page entry '${id}' was not found or update failed.`);
        }

        const revalidation = await revalidatePortfolioPaths(['/now', '/'], 'mcp');
        return toolSuccess({
          nowPage: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('update now page entry', error);
      }
    }
  );

  server.registerTool(
    'now_delete',
    {
      title: 'Delete Now Page Entry',
      description:
        'Permanently delete a `/now` page item from Postgres CMS (and archive in Notion if synced), then revalidate `/now`. Requires explicit `confirm: true`.',
      inputSchema: ConfirmDeleteInputSchema,
      annotations: EXTERNAL_DELETE_ANNOTATIONS,
    },
    async ({ id }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const deleted = await deleteNowPage(id);
        if (!deleted) {
          return toolError(`Now page entry '${id}' was not found.`);
        }

        const revalidation = await revalidatePortfolioPaths(['/now', '/'], 'mcp');
        return toolSuccess({
          deleted: true,
          id,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('delete now page entry', error);
      }
    }
  );
}
