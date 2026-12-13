import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { PERSONA_TYPES } from '@/types/persona';
import { HeroContentInputSchema } from '@/lib/contracts/cms';
import {
  getAllHeroContent,
  getHeroContent,
  updateHeroContent,
  revalidatePortfolioPaths,
} from '@/lib/cms';
import {
  READ_ONLY_ANNOTATIONS,
  UPDATE_ANNOTATIONS,
  ensureDatabaseReady,
  formatToolCatchError,
  toolError,
  toolSuccess,
} from '../helpers';

const PersonaParamSchema = z.object({
  persona: z
    .enum(PERSONA_TYPES)
    .describe('Visitor persona identifier (recruiter, engineer, designer, cto, gamer, curious)'),
});

export function registerHeroTools(server: McpServer): void {
  server.registerTool(
    'hero_list',
    {
      title: 'List All Persona Hero Content',
      description:
        'Retrieve hero headline, subheadline, CTAs, accent styling, and stats visibility across all 6 adaptive visitor personas.',
      inputSchema: z.object({}),
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async () => {
      try {
        const heroes = await getAllHeroContent();
        return toolSuccess({
          personas: [...PERSONA_TYPES],
          heroes,
        });
      } catch (error) {
        return formatToolCatchError('list hero content', error);
      }
    }
  );

  server.registerTool(
    'hero_get',
    {
      title: 'Get Hero Content for Persona',
      description:
        'Retrieve the customized hero content for a specific visitor persona (falls back to clean defaults if not yet persisted).',
      inputSchema: PersonaParamSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ persona }) => {
      try {
        const hero = await getHeroContent(persona);
        return toolSuccess({ hero });
      } catch (error) {
        return formatToolCatchError(`fetch hero content for ${persona}`, error);
      }
    }
  );

  server.registerTool(
    'hero_upsert',
    {
      title: 'Upsert Persona Hero Content',
      description:
        'Create or update the hero content (headline, subheadline, primary/secondary CTAs, accentColor, showStats) for a specific visitor persona and revalidate the homepage.',
      inputSchema: HeroContentInputSchema,
      annotations: UPDATE_ANNOTATIONS,
    },
    async (input) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const { persona, ...fields } = input;
        const updated = await updateHeroContent(persona, fields);
        if (!updated) {
          return toolError(`Failed to upsert hero content for persona '${persona}'.`);
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          hero: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('upsert hero content', error);
      }
    }
  );
}
