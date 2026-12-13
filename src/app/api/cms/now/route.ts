import { NextRequest, NextResponse } from 'next/server';
import { NowPageInputSchema } from '@/lib/contracts/cms';
import {
  getNowPagesFromDB,
  addNowPage,
  updateNowPage,
  deleteNowPage,
  revalidatePortfolioPaths,
} from '@/lib/cms';
import {
  parseJsonBody,
  parsePartialUpdate,
  parseUuid,
  requireAdminSession,
  validationErrorResponse,
} from '@/lib/cms/route-helpers';

const NowPageUpdateSchema = NowPageInputSchema.partial();

export async function GET() {
  try {
    const items = await getNowPagesFromDB();
    return NextResponse.json({ success: true, data: items });
  } catch (error) {
    console.error('Error fetching now pages:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch now pages' },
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

    const parsed = NowPageInputSchema.safeParse(json.body);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const result = await addNowPage({
      ...parsed.data,
      source: 'local',
      notionId: null,
    });

    if (!result) {
      return NextResponse.json(
        { success: false, error: 'Failed to add now page (slug may already exist)' },
        { status: 409 }
      );
    }

    await revalidatePortfolioPaths(['/now', '/'], 'cms');
    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    console.error('Error adding now page:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to add now page' },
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
    const idResult = parseUuid(rawId, 'Now Page ID');
    if (!idResult.ok) return idResult.response;

    const parsedUpdate = parsePartialUpdate(NowPageUpdateSchema, rawRest);
    if (!parsedUpdate.ok) return parsedUpdate.response;

    const result = await updateNowPage(idResult.id, parsedUpdate.data);
    if (!result) {
      return NextResponse.json(
        { success: false, error: 'Now page not found or update failed' },
        { status: 404 }
      );
    }

    await revalidatePortfolioPaths(['/now', '/'], 'cms');
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error('Error updating now page:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update now page' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const idResult = parseUuid(searchParams.get('id'), 'Now Page ID');
    if (!idResult.ok) return idResult.response;

    const deleted = await deleteNowPage(idResult.id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Now page not found' },
        { status: 404 }
      );
    }

    await revalidatePortfolioPaths(['/now', '/'], 'cms');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting now page:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete now page' },
      { status: 500 }
    );
  }
}
