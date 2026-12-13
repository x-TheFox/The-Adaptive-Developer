import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { AboutInputSchema } from '@/lib/contracts/cms';
import { getAbout, updateAbout, revalidatePortfolioPaths } from '@/lib/cms';
import {
  READ_ONLY_ANNOTATIONS,
  UPDATE_ANNOTATIONS,
  createPatchSchema,
  ensureDatabaseReady,
  formatToolCatchError,
  pickDefinedPatchFields,
  toolError,
  toolSuccess,
} from '../helpers';

const AboutUpdateInputSchema = createPatchSchema(AboutInputSchema);

export function registerAboutTools(server: McpServer): void {
  server.registerTool(
    'about_get',
    {
      title: 'Get About Section',
      description:
        'Retrieve the portfolio About section content, markdown narrative, key highlights, and timeline visibility flag.',
      inputSchema: z.object({}),
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async () => {
      try {
        const about = await getAbout();
        return toolSuccess({ about });
      } catch (error) {
        return formatToolCatchError('fetch about section', error);
      }
    }
  );

  server.registerTool(
    'about_update',
    {
      title: 'Update About Section',
      description:
        'Partially update the portfolio About section (title, markdown content, highlights array, showTimeline) and revalidate the homepage cache.',
      inputSchema: AboutUpdateInputSchema,
      annotations: UPDATE_ANNOTATIONS,
    },
    async (args) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const patch = pickDefinedPatchFields(args as Record<string, unknown>);
        if (!patch.ok) return patch.error;

        const updated = await updateAbout(patch.data);
        if (!updated) {
          return toolError('Failed to update about section in Postgres.');
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          about: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('update about section', error);
      }
    }
  );
}
