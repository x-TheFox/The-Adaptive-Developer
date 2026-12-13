import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { PERSONA_TYPES } from '@/types/persona';
import { SkillInputSchema } from '@/lib/contracts/cms';
import {
  getSkills,
  addSkill,
  updateSkill,
  deleteSkill,
  revalidatePortfolioPaths,
} from '@/lib/cms';
import {
  ConfirmDeleteInputSchema,
  CREATE_ANNOTATIONS,
  DELETE_ANNOTATIONS,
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

const SkillsListInputSchema = z.object({
  category: z.string().trim().optional().describe('Filter by skill category'),
  persona: z
    .union([z.enum(PERSONA_TYPES), z.literal('global')])
    .optional()
    .describe('Filter by target persona visibility or global'),
  ...PaginationInputShape,
});

const SkillUpdateInputSchema = createPatchSchema(SkillInputSchema).extend({
  id: z.uuid('Valid Skill UUID is required').describe('UUID of the skill to update'),
});

export function registerSkillTools(server: McpServer): void {
  server.registerTool(
    'skills_list',
    {
      title: 'List Portfolio Skills',
      description:
        'List portfolio skills ordered by sortOrder, with optional filtering by category or persona visibility.',
      inputSchema: SkillsListInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ category, persona, limit, offset }) => {
      try {
        let items = await getSkills();
        if (category) {
          items = items.filter((s) => s.category.toLowerCase() === category.toLowerCase());
        }
        if (persona) {
          items = items.filter(
            (s) => Array.isArray(s.personas) && s.personas.includes(persona)
          );
        }
        return toolSuccess(paginateItems(items, limit, offset));
      } catch (error) {
        return formatToolCatchError('list skills', error);
      }
    }
  );

  server.registerTool(
    'skills_create',
    {
      title: 'Create Portfolio Skill',
      description:
        'Add a new skill entry (name, level 0-100, category, years, icon, personas, sortOrder) and revalidate the homepage.',
      inputSchema: SkillInputSchema,
      annotations: CREATE_ANNOTATIONS,
    },
    async (input) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const created = await addSkill({
          name: input.name,
          level: input.level,
          category: input.category,
          years: input.years ?? null,
          icon: input.icon ?? null,
          sortOrder: input.sortOrder,
          personas: input.personas,
          source: 'local',
          notionId: null,
        });

        if (!created) {
          return toolError('Failed to create skill.');
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          skill: created,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('create skill', error);
      }
    }
  );

  server.registerTool(
    'skills_update',
    {
      title: 'Update Portfolio Skill',
      description:
        'Partially update a skill by UUID (`id`), preserving omitted fields, and revalidate the homepage.',
      inputSchema: SkillUpdateInputSchema,
      annotations: UPDATE_ANNOTATIONS,
    },
    async ({ id, ...rest }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const patch = pickDefinedPatchFields(rest as Record<string, unknown>);
        if (!patch.ok) return patch.error;

        const updated = await updateSkill(id, patch.data);
        if (!updated) {
          return toolError(`Skill '${id}' was not found or update failed.`);
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          skill: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('update skill', error);
      }
    }
  );

  server.registerTool(
    'skills_delete',
    {
      title: 'Delete Portfolio Skill',
      description:
        'Permanently delete a skill by UUID (`id`) and revalidate the homepage. Requires explicit `confirm: true`.',
      inputSchema: ConfirmDeleteInputSchema,
      annotations: DELETE_ANNOTATIONS,
    },
    async ({ id }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const existing = (await getSkills()).find((s) => s.id === id);
        if (!existing) {
          return toolError(`Skill '${id}' was not found.`);
        }

        const deleted = await deleteSkill(id);
        if (!deleted) {
          return toolError(`Failed to delete skill '${id}'.`);
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          deleted: true,
          id,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('delete skill', error);
      }
    }
  );
}
