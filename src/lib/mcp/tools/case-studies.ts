import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { CaseStudyInputSchema } from '@/lib/contracts/cms';
import {
  getCaseStudiesFromDB,
  addCaseStudy,
  updateCaseStudy,
  deleteCaseStudy,
  revalidatePortfolioPaths,
} from '@/lib/cms';
import { getCaseStudies, getCaseStudyBySlug } from '@/lib/notion/case-studies';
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

const CaseStudiesListInputSchema = z.object({
  industry: z
    .enum(['tech', 'finance', 'healthcare', 'retail', 'gaming', 'other'])
    .optional()
    .describe('Filter by industry'),
  type: z
    .enum(['product-design', 'system-design', 'ux-research', 'branding', 'full-project'])
    .optional()
    .describe('Filter by case study type'),
  featured: z.boolean().optional().describe('Filter by featured flag'),
  includeMerged: z
    .boolean()
    .default(false)
    .describe('When true, merges Postgres + Notion case studies via getCaseStudies()'),
  ...PaginationInputShape,
});

const CaseStudyUpdateInputSchema = createPatchSchema(CaseStudyInputSchema).extend({
  id: z.uuid('Valid Case Study UUID is required').describe('UUID of the case study to update'),
});

export function registerCaseStudyTools(server: McpServer): void {
  server.registerTool(
    'case_studies_list',
    {
      title: 'List Portfolio Case Studies',
      description:
        'List case studies from Postgres CMS, or set includeMerged=true to merge Postgres and published Notion case studies.',
      inputSchema: CaseStudiesListInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ industry, type, featured, includeMerged, limit, offset }) => {
      try {
        if (includeMerged) {
          let merged = await getCaseStudies();
          if (industry) merged = merged.filter((cs) => cs.industry === industry);
          if (type) merged = merged.filter((cs) => cs.type === type);
          if (featured !== undefined) {
            merged = merged.filter((cs) => Boolean(cs.featured) === featured);
          }
          return toolSuccess({
            source: 'merged',
            ...paginateItems(merged, limit, offset),
          });
        }

        let items = await getCaseStudiesFromDB();
        if (industry) items = items.filter((cs) => cs.industry === industry);
        if (type) items = items.filter((cs) => cs.type === type);
        if (featured !== undefined) {
          items = items.filter((cs) => Boolean(cs.featured) === featured);
        }

        return toolSuccess({
          source: 'postgres',
          ...paginateItems(items, limit, offset),
        });
      } catch (error) {
        return formatToolCatchError('list case studies', error);
      }
    }
  );

  server.registerTool(
    'case_studies_get',
    {
      title: 'Get Portfolio Case Study',
      description:
        'Retrieve a single case study by Postgres UUID (`id`) or URL `slug` (falls back to Notion when querying by slug).',
      inputSchema: IdOrSlugInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ id, slug }) => {
      try {
        if (!id && !slug) {
          return toolError('Provide either `id` (UUID) or `slug` to retrieve a case study.');
        }

        const dbItems = await getCaseStudiesFromDB();
        if (id) {
          const match = dbItems.find((item) => item.id === id);
          if (!match) {
            return toolError(`Case study with id '${id}' was not found in Postgres.`);
          }
          return toolSuccess({ source: 'postgres', caseStudy: match });
        }

        const localBySlug = dbItems.find((item) => item.slug === slug);
        if (localBySlug) {
          return toolSuccess({ source: 'postgres', caseStudy: localBySlug });
        }

        const notionBySlug = await getCaseStudyBySlug(slug!);
        if (!notionBySlug) {
          return toolError(`Case study with slug '${slug}' was not found.`);
        }

        return toolSuccess({ source: 'notion', caseStudy: notionBySlug });
      } catch (error) {
        return formatToolCatchError('fetch case study', error);
      }
    }
  );

  server.registerTool(
    'case_studies_create',
    {
      title: 'Create Portfolio Case Study',
      description:
        'Create a new case study in Postgres CMS (and sync to Notion if configured), then revalidate case-study routes.',
      inputSchema: CaseStudyInputSchema,
      annotations: EXTERNAL_CREATE_ANNOTATIONS,
    },
    async (input) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const created = await addCaseStudy({
          ...input,
          source: 'local',
          notionId: null,
        });

        if (!created) {
          return toolError(
            `Failed to create case study '${input.slug}'. Ensure the slug is unique.`
          );
        }

        const revalidation = await revalidatePortfolioPaths(
          ['/', '/case-studies', `/case-studies/${created.slug}`],
          'mcp'
        );

        return toolSuccess({
          caseStudy: created,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('create case study', error);
      }
    }
  );

  server.registerTool(
    'case_studies_update',
    {
      title: 'Update Portfolio Case Study',
      description:
        'Partially update a case study by UUID (`id`), preserving omitted fields (and syncing to Notion if linked), then revalidate routes.',
      inputSchema: CaseStudyUpdateInputSchema,
      annotations: EXTERNAL_UPDATE_ANNOTATIONS,
    },
    async ({ id, ...rest }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const patch = pickDefinedPatchFields(rest as Record<string, unknown>);
        if (!patch.ok) return patch.error;

        const updated = await updateCaseStudy(id, patch.data);
        if (!updated) {
          return toolError(`Case study '${id}' was not found or update failed.`);
        }

        const revalidation = await revalidatePortfolioPaths(
          ['/', '/case-studies', `/case-studies/${updated.slug}`],
          'mcp'
        );

        return toolSuccess({
          caseStudy: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('update case study', error);
      }
    }
  );

  server.registerTool(
    'case_studies_delete',
    {
      title: 'Delete Portfolio Case Study',
      description:
        'Permanently delete a case study from Postgres CMS (and archive in Notion if synced), then revalidate routes. Requires explicit `confirm: true`.',
      inputSchema: ConfirmDeleteInputSchema,
      annotations: EXTERNAL_DELETE_ANNOTATIONS,
    },
    async ({ id }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const existing = (await getCaseStudiesFromDB()).find((cs) => cs.id === id);
        if (!existing) {
          return toolError(`Case study '${id}' was not found.`);
        }

        const deleted = await deleteCaseStudy(id);
        if (!deleted) {
          return toolError(`Failed to delete case study '${id}'.`);
        }

        const revalidation = await revalidatePortfolioPaths(
          ['/', '/case-studies', '/case-studies/[slug]'],
          'mcp'
        );

        return toolSuccess({
          deleted: true,
          id,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('delete case study', error);
      }
    }
  );
}
