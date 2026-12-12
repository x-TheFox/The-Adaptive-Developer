import { NextRequest, NextResponse } from 'next/server';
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
  parseJsonBody,
  parsePartialUpdate,
  parseUuid,
  requireAdminSession,
  validationErrorResponse,
} from '@/lib/cms/route-helpers';

const ExperienceCreateSchema = ExperienceInputSchema.extend({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Slug may only contain letters, numbers, hyphens, and underscores')
    .optional(),
  featured: z.boolean().optional(),
});

const ExperienceUpdateSchema = ExperienceCreateSchema.omit({ id: true }).partial();

export async function GET() {
  try {
    const items = await getExperiences();
    return NextResponse.json({ success: true, data: items });
  } catch (error) {
    console.error('Error fetching experiences:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch experiences' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) return auth.response;

    const json = await parseJsonBody(request);
    if (!json.ok) return json.response;

    const parsed = ExperienceCreateSchema.safeParse(json.body);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const payload = { ...parsed.data };
    delete payload.id;
    const result = await addExperience({
      ...payload,
      featured: payload.featured ?? false,
      source: 'local',
      notionId: null,
    });

    if (!result) {
      return NextResponse.json(
        { success: false, error: 'Failed to add experience' },
        { status: 500 }
      );
    }

    await revalidatePortfolioPaths(['/'], 'cms');
    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    console.error('Error adding experience:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to add experience' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) return auth.response;

    const json = await parseJsonBody(request);
    if (!json.ok) return json.response;

    const { id: rawId, ...rawRest } = json.body;
    const idResult = parseUuid(rawId, 'Experience ID');
    if (!idResult.ok) return idResult.response;

    const parsedUpdate = parsePartialUpdate(ExperienceUpdateSchema, rawRest);
    if (!parsedUpdate.ok) return parsedUpdate.response;

    const result = await updateExperience(idResult.id, parsedUpdate.data);
    if (!result) {
      return NextResponse.json(
        { success: false, error: 'Experience not found or update failed' },
        { status: 404 }
      );
    }

    await revalidatePortfolioPaths(['/'], 'cms');
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error('Error updating experience:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update experience' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const idResult = parseUuid(searchParams.get('id'), 'Experience ID');
    if (!idResult.ok) return idResult.response;

    const deleted = await deleteExperience(idResult.id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Experience not found' },
        { status: 404 }
      );
    }

    await revalidatePortfolioPaths(['/'], 'cms');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting experience:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete experience' },
      { status: 500 }
    );
  }
}
