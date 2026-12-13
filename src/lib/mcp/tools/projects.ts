import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ProjectInputSchema } from '@/lib/contracts/cms';
import {
  getProjectsFromDB,
  addProject,
  updateProject,
  deleteProject,
  revalidatePortfolioPaths,
} from '@/lib/cms';
import { getProjects, getProjectBySlug } from '@/lib/notion/projects';
import {
  ConfirmDeleteInputSchema,
  CREATE_ANNOTATIONS,
  EXTERNAL_DELETE_ANNOTATIONS,
  IdOrSlugInputSchema,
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

const ProjectsListInputSchema = z.object({
  status: z
    .string()
    .trim()
    .optional()
    .describe("Filter by status (e.g. 'Done', 'In progress', 'Not started', 'published', 'draft')"),
  category: z.string().trim().optional().describe('Filter by category (e.g. ai, web, game, design)'),
  featured: z.boolean().optional().describe('Filter by featured flag'),
  includeMerged: z
    .boolean()
    .default(false)
    .describe('When true, returns merged Postgres + Notion published projects via getProjects() instead of raw CMS table rows'),
  ...PaginationInputShape,
});

const ProjectUpdateInputSchema = createPatchSchema(ProjectInputSchema).extend({
  id: z.uuid('Valid Project UUID is required').describe('UUID of the project to update'),
});

export function registerProjectTools(server: McpServer): void {
  server.registerTool(
    'projects_list',
    {
      title: 'List Portfolio Projects',
      description:
        'List portfolio projects from Postgres CMS (including drafts and UUIDs for updates/deletes), or set includeMerged=true to read the merged Postgres + Notion published feed.',
      inputSchema: ProjectsListInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ status, category, featured, includeMerged, limit, offset }) => {
      try {
        if (includeMerged) {
          let merged = await getProjects();
          if (status) {
            merged = merged.filter((p) => p.status.toLowerCase() === status.toLowerCase());
          }
          if (category) {
            merged = merged.filter((p) => p.category.toLowerCase() === category.toLowerCase());
          }
          if (featured !== undefined) {
            merged = merged.filter((p) => Boolean(p.featured) === featured);
          }
          return toolSuccess({
            source: 'merged',
            ...paginateItems(merged, limit, offset),
          });
        }

        let items = await getProjectsFromDB();
        if (status) {
          items = items.filter((p) => p.status.toLowerCase() === status.toLowerCase());
        }
        if (category) {
          items = items.filter((p) => (p.category ?? '').toLowerCase() === category.toLowerCase());
        }
        if (featured !== undefined) {
          items = items.filter((p) => Boolean(p.featured) === featured);
        }

        return toolSuccess({
          source: 'postgres',
          ...paginateItems(items, limit, offset),
        });
      } catch (error) {
        return formatToolCatchError('list projects', error);
      }
    }
  );

  server.registerTool(
    'projects_get',
    {
      title: 'Get Portfolio Project',
      description:
        'Retrieve a single project by Postgres UUID (`id`) or URL `slug`. Checks Postgres first and falls back to published Notion projects when querying by slug.',
      inputSchema: IdOrSlugInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ id, slug }) => {
      try {
        if (!id && !slug) {
          return toolError('Provide either `id` (UUID) or `slug` to retrieve a project.');
        }

        const dbItems = await getProjectsFromDB();
        if (id) {
          const match = dbItems.find((item) => item.id === id);
          if (!match) {
            return toolError(`Project with id '${id}' was not found in Postgres.`);
          }
          return toolSuccess({ source: 'postgres', project: match });
        }

        const localBySlug = dbItems.find((item) => item.slug === slug);
        if (localBySlug) {
          return toolSuccess({ source: 'postgres', project: localBySlug });
        }

        const mergedBySlug = await getProjectBySlug(slug!);
        if (!mergedBySlug) {
          return toolError(`Project with slug '${slug}' was not found.`);
        }

        return toolSuccess({ source: 'notion', project: mergedBySlug });
      } catch (error) {
        return formatToolCatchError('fetch project', error);
      }
    }
  );

  server.registerTool(
    'projects_create',
    {
      title: 'Create Portfolio Project',
      description:
        'Create a new project record in Postgres CMS with validated slug, status, category, techStack, markdown content, and metadata, then revalidate portfolio routes.',
      inputSchema: ProjectInputSchema,
      annotations: CREATE_ANNOTATIONS,
    },
    async (input) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const created = await addProject({
          ...input,
          source: 'local',
          notionId: null,
        });

        if (!created) {
          return toolError(
            `Failed to create project '${input.slug}'. Ensure the slug is unique.`
          );
        }

        const revalidation = await revalidatePortfolioPaths(
          ['/', '/projects', `/projects/${created.slug}`, '/now'],
          'mcp'
        );

        return toolSuccess({
          project: created,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('create project', error);
      }
    }
  );

  server.registerTool(
    'projects_update',
    {
      title: 'Update Portfolio Project',
      description:
        'Partially update an existing project in Postgres CMS by UUID (`id`), preserving omitted fields, and revalidate portfolio routes.',
      inputSchema: ProjectUpdateInputSchema,
      annotations: UPDATE_ANNOTATIONS,
    },
    async ({ id, ...rest }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const patch = pickDefinedPatchFields(rest as Record<string, unknown>);
        if (!patch.ok) return patch.error;

        const updated = await updateProject(id, patch.data);
        if (!updated) {
          return toolError(
            `Project '${id}' was not found or could not be updated (check slug uniqueness).`
          );
        }

        const revalidation = await revalidatePortfolioPaths(
          ['/', '/projects', `/projects/${updated.slug}`, '/now'],
          'mcp'
        );

        return toolSuccess({
          project: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('update project', error);
      }
    }
  );

  server.registerTool(
    'projects_delete',
    {
      title: 'Delete Portfolio Project',
      description:
        'Permanently delete a project from Postgres CMS (and archive its linked Notion page if synced). Requires explicit `confirm: true`.',
      inputSchema: ConfirmDeleteInputSchema,
      annotations: EXTERNAL_DELETE_ANNOTATIONS,
    },
    async ({ id }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const deleted = await deleteProject(id);
        if (!deleted) {
          return toolError(`Project '${id}' was not found.`);
        }

        const revalidation = await revalidatePortfolioPaths(
          ['/', '/projects', '/projects/[slug]', '/now'],
          'mcp'
        );

        return toolSuccess({
          deleted: true,
          id,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('delete project', error);
      }
    }
  );
}
