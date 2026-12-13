import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ProfileInputSchema } from '@/lib/contracts/cms';
import { getProfile, updateProfile, revalidatePortfolioPaths } from '@/lib/cms';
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

const ProfileUpdateInputSchema = createPatchSchema(ProfileInputSchema);

export function registerProfileTools(server: McpServer): void {
  server.registerTool(
    'profile_get',
    {
      title: 'Get Portfolio Profile',
      description:
        'Retrieve the portfolio owner profile (name, email, bio, shortBio, avatar/resume URLs, socialLinks, location, and availability status). Falls back to default metadata if the database is unconfigured or empty.',
      inputSchema: z.object({}),
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async () => {
      try {
        const profileData = await getProfile();
        return toolSuccess({ profile: profileData });
      } catch (error) {
        return formatToolCatchError('fetch profile', error);
      }
    }
  );

  server.registerTool(
    'profile_update',
    {
      title: 'Update Portfolio Profile',
      description:
        'Partially update the portfolio owner profile (name, email, bio, shortBio, profileImageUrl, resumeUrl, socialLinks, location, available) and revalidate the homepage cache.',
      inputSchema: ProfileUpdateInputSchema,
      annotations: UPDATE_ANNOTATIONS,
    },
    async (args) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const patch = pickDefinedPatchFields(args as Record<string, unknown>);
        if (!patch.ok) return patch.error;

        const updated = await updateProfile(patch.data);
        if (!updated) {
          return toolError('Failed to update profile in Postgres.');
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          profile: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('update profile', error);
      }
    }
  );
}
