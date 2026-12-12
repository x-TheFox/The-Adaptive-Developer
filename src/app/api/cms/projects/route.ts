import { NextRequest, NextResponse } from 'next/server';
import { ProjectInputSchema } from '@/lib/contracts/cms';
import {
  getProjectsFromDB,
  addProject,
  updateProject,
  deleteProject,
  revalidatePortfolioPaths,
} from '@/lib/cms';
import {
  parseJsonBody,
  parsePartialUpdate,
  parseUuid,
  requireAdminSession,
  validationErrorResponse,
} from '@/lib/cms/route-helpers';

const ProjectUpdateSchema = ProjectInputSchema.partial();

export async function GET() {
  try {
    const items = await getProjectsFromDB();
    return NextResponse.json({ success: true, data: items });
  } catch (error) {
    console.error('Error fetching projects:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch projects' },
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

    const parsed = ProjectInputSchema.safeParse(json.body);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const result = await addProject({
      ...parsed.data,
      source: 'local',
      notionId: null,
    });

    if (!result) {
      return NextResponse.json(
        { success: false, error: 'Failed to add project (slug may already exist)' },
        { status: 409 }
      );
    }

    await revalidatePortfolioPaths(
      ['/', '/projects', `/projects/${result.slug}`, '/now'],
      'cms'
    );
    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    console.error('Error adding project:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to add project' },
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
    const idResult = parseUuid(rawId, 'Project ID');
    if (!idResult.ok) return idResult.response;

    const parsedUpdate = parsePartialUpdate(ProjectUpdateSchema, rawRest);
    if (!parsedUpdate.ok) return parsedUpdate.response;

    const result = await updateProject(idResult.id, parsedUpdate.data);
    if (!result) {
      return NextResponse.json(
        { success: false, error: 'Project not found or update failed' },
        { status: 404 }
      );
    }

    await revalidatePortfolioPaths(
      ['/', '/projects', `/projects/${result.slug}`, '/now'],
      'cms'
    );
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error('Error updating project:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update project' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const idResult = parseUuid(searchParams.get('id'), 'Project ID');
    if (!idResult.ok) return idResult.response;

    const deleted = await deleteProject(idResult.id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Project not found' },
        { status: 404 }
      );
    }

    await revalidatePortfolioPaths(['/', '/projects', '/projects/[slug]', '/now'], 'cms');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting project:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete project' },
      { status: 500 }
    );
  }
}
