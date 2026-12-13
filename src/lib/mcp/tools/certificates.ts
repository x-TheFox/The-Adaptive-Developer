import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { CertificateInputSchema } from '@/lib/contracts/cms';
import {
  getCertificates,
  addCertificate,
  updateCertificate,
  deleteCertificate,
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

const CertificatesListInputSchema = z.object({
  featured: z.boolean().optional().describe('Optional filter by featured flag'),
  ...PaginationInputShape,
});

const CertificateUpdateInputSchema = createPatchSchema(CertificateInputSchema).extend({
  id: z.uuid('Valid Certificate UUID is required').describe('UUID of the certificate to update'),
});

export function registerCertificateTools(server: McpServer): void {
  server.registerTool(
    'certificates_list',
    {
      title: 'List Portfolio Certificates',
      description: 'List certifications and credentials ordered by sortOrder.',
      inputSchema: CertificatesListInputSchema,
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async ({ featured, limit, offset }) => {
      try {
        let items = await getCertificates();
        if (featured !== undefined) {
          items = items.filter((cert) => Boolean(cert.featured) === featured);
        }
        return toolSuccess(paginateItems(items, limit, offset));
      } catch (error) {
        return formatToolCatchError('list certificates', error);
      }
    }
  );

  server.registerTool(
    'certificates_create',
    {
      title: 'Create Portfolio Certificate',
      description:
        'Add a new certificate or credential (name, issuer, dates, credentialId/Url, imageUrl, skills, featured, sortOrder) and revalidate the homepage.',
      inputSchema: CertificateInputSchema,
      annotations: CREATE_ANNOTATIONS,
    },
    async (input) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const created = await addCertificate({
          name: input.name,
          issuer: input.issuer,
          issueDate: input.issueDate ?? null,
          expiryDate: input.expiryDate ?? null,
          credentialId: input.credentialId ?? null,
          credentialUrl: input.credentialUrl ?? null,
          imageUrl: input.imageUrl ?? null,
          skills: input.skills,
          featured: input.featured,
          sortOrder: input.sortOrder,
          source: 'local',
          notionId: null,
        });

        if (!created) {
          return toolError('Failed to create certificate.');
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          certificate: created,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('create certificate', error);
      }
    }
  );

  server.registerTool(
    'certificates_update',
    {
      title: 'Update Portfolio Certificate',
      description:
        'Partially update a certificate by UUID (`id`), preserving omitted fields, and revalidate the homepage.',
      inputSchema: CertificateUpdateInputSchema,
      annotations: UPDATE_ANNOTATIONS,
    },
    async ({ id, ...rest }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const patch = pickDefinedPatchFields(rest as Record<string, unknown>);
        if (!patch.ok) return patch.error;

        const updated = await updateCertificate(id, patch.data);
        if (!updated) {
          return toolError(`Certificate '${id}' was not found or update failed.`);
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          certificate: updated,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('update certificate', error);
      }
    }
  );

  server.registerTool(
    'certificates_delete',
    {
      title: 'Delete Portfolio Certificate',
      description:
        'Permanently delete a certificate by UUID (`id`) and revalidate the homepage. Requires explicit `confirm: true`.',
      inputSchema: ConfirmDeleteInputSchema,
      annotations: DELETE_ANNOTATIONS,
    },
    async ({ id }) => {
      try {
        const dbError = ensureDatabaseReady();
        if (dbError) return dbError;

        const existing = (await getCertificates()).find((c) => c.id === id);
        if (!existing) {
          return toolError(`Certificate '${id}' was not found.`);
        }

        const deleted = await deleteCertificate(id);
        if (!deleted) {
          return toolError(`Failed to delete certificate '${id}'.`);
        }

        const revalidation = await revalidatePortfolioPaths(['/'], 'mcp');
        return toolSuccess({
          deleted: true,
          id,
          revalidation,
        });
      } catch (error) {
        return formatToolCatchError('delete certificate', error);
      }
    }
  );
}
