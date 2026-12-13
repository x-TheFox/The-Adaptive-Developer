import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ExperienceInputSchema } from '@/lib/contracts/cms';
import {
  getExperiences,
  addExperience,
  updateExperience,
  deleteExperience,
  revalidatePortfolioPaths,
} from '@/lib/cms';
import {
  ConfirmDeleteInputSchema,
  CREATE_ANNOTATIONS,
  DELETE_ANNOTATIONS,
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

const ExperienceCreateInputSchema = ExperienceInputSchema.omit({ id: true }).extend({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Slug may only contain letters, numbers, hyphens, and underscores')
    .optional()
    .describe('Optional unique URL slug (auto-generated from company/role/period if omitted)'),
  featured: z.boolean().optional().describe('Whether to feature this experience entry'),
});

const ExperienceUpdateInputSchema = createPatchSchema(ExperienceCreateInputSchema).extend({
  id: z.uuid('Valid Experience UUID is required').describe('UUID of the experience entry to update'),
});

const ExperienceListInputSchema = z.object({
  currentOnly: z
    .boolean()
    .optional()
    .describe('When true, returns only current roles (`current === true`)'),
  ...PaginationInputShape,
});

export function registerExperienceTools(server: McpServer): void {
  server.registerTool(
    'experience_list',
    {
      title: 'List Work Experiences',
      description:
        'List work history / experience entries ordered by sortOrder and creation date, with optional filtering for current roles.',
      inputSchema: ExperienceListInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ currentOnly, limit, offset }) => {
      try {
        let items = await getExperiences();
        if (currentOnly !== undefined) {
          items = items.filter((item) => item.current === currentOnly);
        }
        return toolSuccess(paginateItems(items, limit, offset));
      } catch (error) {
        return formatToolCatchError('list experiences', error);
      }
    }
  );

  server.registerTool(
    'experience_get',
    {
      title: 'Get Work Experience',
      description: 'Retrieve a single experience record by UUID (`id`) or `slug`.',
      inputSchema: IdOrSlugInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ id, slug }) => {
      try {
        if (!id && !slug) {
          return toolError('Provide either `id` (UUID) or `slug` to retrieve an experience.');
        }

        const items = await getExperiences();
        const match = id
          ? items.find((item) => item.id === id)
          : items.find((item) => item.slug === slug);

        if (!match) {
          return toolError(
            id
              ? `Experience with id '${id}' was not found.`
              : `Experience with slug '${slug}' was not found.`
          );
        }

        return toolSuccess({ experience: match });
      } catch (error) {
        return formatToolCatchError('fetch experience', error);
      }
    }
  );

  server.registerTool(
    'experience_create',
    {
      title: 'Create Work Experience',
      description:
        'Create a new work experience entry (company, role, period, achievements, techStack, dates, sortOrder) and revalidate the homepage.',
      inputSchema: ExperienceCreateInputSchema,
      annotations: CREATE_ANNOTATIONS,
    },
    async (input) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const created = await addExperience({
          ...input,
          featured: input.featured ?? false,
          source: 'local',
          notionId: null,
        });

        if (!created) {
          return toolError('Failed to create experience entry.');
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          experience: created,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('create experience', error);
      }
    }
  );

  server.registerTool(
    'experience_update',
    {
      title: 'Update Work Experience',
      description:
        'Partially update a work experience entry by UUID (`id`), preserving omitted fields, and revalidate the homepage.',
      inputSchema: ExperienceUpdateInputSchema,
      annotations: UPDATE_ANNOTATIONS,
    },
    async ({ id, ...rest }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const patch = pickDefinedPatchFields(rest as Record<string, unknown>);
        if (!patch.ok) return patch.error;

        const updated = await updateExperience(id, patch.data);
        if (!updated) {
          return toolError(`Experience '${id}' was not found or update failed.`);
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          experience: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('update experience', error);
      }
    }
  );

  server.registerTool(
    'experience_delete',
    {
      title: 'Delete Work Experience',
      description:
        'Permanently delete a work experience entry by UUID (`id`) and revalidate the homepage. Requires explicit `confirm: true`.',
      inputSchema: ConfirmDeleteInputSchema,
      annotations: DELETE_ANNOTATIONS,
    },
    async ({ id }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const deleted = await deleteExperience(id);
        if (!deleted) {
          return toolError(`Experience '${id}' was not found.`);
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          deleted: true,
          id,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('delete experience', error);
      }
    }
  );
}
