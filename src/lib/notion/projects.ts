import { PageObjectResponse, RichTextItemResponse } from '@notionhq/client/build/src/api-endpoints';
import { queryDatabase, getPageBlocks, extractPlainText } from './client';
import { parseBlocks, ParsedBlock } from './blocks';
import { parseMarkdownToBlocks } from './markdown';
import { getProjectsFromDB } from '@/lib/cms';
import type { ProjectRecord } from '@/lib/db/schema';

// Project data structure
export interface Project {
  id: string;
  slug: string;
  title: string;
  description: string;
  techStack: string[];
  category: 'web' | 'game' | 'ai' | 'design' | 'other';
  featured: boolean;
  coverImage?: string;
  status: 'published' | 'draft' | 'in-progress';
  startDate?: string;
  endDate?: string;
  priority?: 'low' | 'medium' | 'high';
  team?: string[];
  progress?: number;
  githubUrl?: string;
  createdAt: string;
  updatedAt: string;
  content?: ParsedBlock[];
}

const VALID_CATEGORIES = new Set<Project['category']>(['web', 'game', 'ai', 'design', 'other']);

function normalizeProjectCategory(raw: string | null | undefined): Project['category'] {
  const lower = (raw ?? 'other').toLowerCase();
  return VALID_CATEGORIES.has(lower as Project['category'])
    ? (lower as Project['category'])
    : 'other';
}

function normalizeProjectStatus(raw: string | null | undefined): Project['status'] {
  switch ((raw ?? '').toLowerCase()) {
    case 'done':
    case 'published':
      return 'published';
    case 'in progress':
    case 'in-progress':
      return 'in-progress';
    default:
      return 'draft';
  }
}

function normalizePriority(raw: string | null | undefined): Project['priority'] {
  const lower = (raw ?? '').toLowerCase();
  return lower === 'low' || lower === 'medium' || lower === 'high' ? lower : undefined;
}

function mapRecordToProject(record: ProjectRecord, includeMarkdownContent = false): Project {
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    description: record.description || '',
    techStack: Array.isArray(record.techStack) ? (record.techStack as string[]) : [],
    category: normalizeProjectCategory(record.category),
    featured: Boolean(record.featured),
    coverImage: record.coverImage || undefined,
    status: normalizeProjectStatus(record.status),
    startDate: record.startDate || undefined,
    endDate: record.endDate || undefined,
    priority: normalizePriority(record.priority),
    team: Array.isArray(record.team) ? (record.team as string[]) : [],
    progress: record.progress ?? undefined,
    githubUrl: record.repositoryUrl || undefined,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    content:
      includeMarkdownContent && record.content
        ? parseMarkdownToBlocks(record.content)
        : undefined,
  };
}

// Extract project from Notion page
function extractProject(page: PageObjectResponse): Project {
  const props = page.properties;

  const getTitle = (prop: unknown): string => {
    if (prop && typeof prop === 'object' && 'title' in prop) {
      return extractPlainText((prop as { title: RichTextItemResponse[] }).title);
    }
    return '';
  };

  const getRichText = (prop: unknown): string => {
    if (prop && typeof prop === 'object' && 'rich_text' in prop) {
      return extractPlainText((prop as { rich_text: RichTextItemResponse[] }).rich_text);
    }
    return '';
  };

  const getMultiSelect = (prop: unknown): string[] => {
    if (prop && typeof prop === 'object' && 'multi_select' in prop) {
      return (prop as { multi_select: Array<{ name: string }> }).multi_select.map((s) => s.name);
    }
    return [];
  };

  const getSelect = (prop: unknown): string => {
    if (prop && typeof prop === 'object' && 'select' in prop) {
      return (prop as { select: { name: string } | null }).select?.name ?? '';
    }
    return '';
  };

  const getStatus = (prop: unknown): string => {
    if (prop && typeof prop === 'object' && 'status' in prop) {
      return (prop as { status: { name: string } | null }).status?.name ?? '';
    }
    return '';
  };

  const getDate = (prop: unknown): string | undefined => {
    if (prop && typeof prop === 'object' && 'date' in prop) {
      const date = (prop as { date: { start: string } | null }).date;
      return date?.start;
    }
    return undefined;
  };

  const getNumber = (prop: unknown): number | undefined => {
    if (prop && typeof prop === 'object' && 'number' in prop) {
      return (prop as { number: number | null }).number ?? undefined;
    }
    return undefined;
  };

  const getCheckbox = (prop: unknown): boolean => {
    if (prop && typeof prop === 'object' && 'checkbox' in prop) {
      return (prop as { checkbox: boolean }).checkbox;
    }
    return false;
  };

  const getFiles = (prop: unknown): string | undefined => {
    if (prop && typeof prop === 'object' && 'files' in prop) {
      const files = (prop as { files: Array<{ file?: { url: string }; external?: { url: string } }> }).files;
      if (files.length > 0) {
        return files[0].file?.url ?? files[0].external?.url;
      }
    }
    return undefined;
  };

  const getURL = (prop: unknown): string | undefined => {
    if (prop && typeof prop === 'object' && 'url' in prop) {
      return (prop as { url: string | null }).url ?? undefined;
    }
    return undefined;
  };

  const category = normalizeProjectCategory(getSelect(props.Category));
  const status = normalizeProjectStatus(getStatus(props.Status));
  const priority = normalizePriority(getSelect(props.Priority));

  return {
    id: page.id,
    slug: getRichText(props.Slug) || page.id,
    title: getTitle(props['Project name']) || getTitle(props.Title) || getTitle(props.Name) || 'Untitled',
    description: getRichText(props.Description),
    techStack: getMultiSelect(props['Tech Stack']),
    category,
    featured: getCheckbox(props.Featured),
    coverImage:
      getFiles(props.Cover) ||
      getFiles(props['Attach file']) ||
      (page.cover?.type === 'external'
        ? page.cover.external.url
        : page.cover?.type === 'file'
          ? page.cover.file.url
          : undefined),
    status,
    startDate: getDate(props['Start date']),
    endDate: getDate(props['End date']),
    priority,
    team: getMultiSelect(props.Team),
    progress: getNumber(props.Progress),
    githubUrl: getURL(props.git) || getURL(props.Git) || getURL(props.GitHub) || getURL(props.github),
    createdAt: page.created_time,
    updatedAt: page.last_edited_time,
  };
}

// Get all published projects (merges Postgres + Notion, Postgres overrides on slug match)
export async function getProjects(): Promise<Project[]> {
  let localProjects: Project[] = [];
  try {
    const dbProjects = await getProjectsFromDB();
    localProjects = dbProjects
      .map((record) => mapRecordToProject(record))
      .filter((project) => project.status === 'published');
  } catch (error) {
    console.error('Error fetching projects from DB:', error);
  }

  let notionProjects: Project[] = [];
  if (process.env.NOTION_PROJECTS_DATABASE_ID) {
    try {
      const pages = await queryDatabase<PageObjectResponse>(
        process.env.NOTION_PROJECTS_DATABASE_ID,
        {
          property: 'Status',
          status: { equals: 'Done' },
        },
        [{ property: 'Featured', direction: 'descending' }]
      );
      notionProjects = pages.map(extractProject);
    } catch (error) {
      console.error('Error fetching projects from Notion:', error);
    }
  } else {
    console.warn('NOTION_PROJECTS_DATABASE_ID not set');
  }

  const projectMap = new Map<string, Project>();
  for (const project of notionProjects) {
    projectMap.set(project.slug, project);
  }
  for (const project of localProjects) {
    projectMap.set(project.slug, project);
  }

  return Array.from(projectMap.values()).sort(
    (a, b) => Number(b.featured) - Number(a.featured)
  );
}

// Get in-progress projects (merges Postgres + Notion, Postgres overrides on slug match)
export async function getInProgressProjects(): Promise<Project[]> {
  let localInProgress: Project[] = [];
  try {
    const dbProjects = await getProjectsFromDB();
    localInProgress = dbProjects
      .map((record) => mapRecordToProject(record, true))
      .filter((project) => project.status === 'in-progress');
  } catch (error) {
    console.error('Error fetching in-progress projects from DB:', error);
  }

  let notionInProgress: Project[] = [];
  if (process.env.NOTION_PROJECTS_DATABASE_ID) {
    try {
      const pages = await queryDatabase<PageObjectResponse>(
        process.env.NOTION_PROJECTS_DATABASE_ID,
        {
          property: 'Status',
          status: { equals: 'In progress' },
        },
        [{ property: 'Priority', direction: 'descending' }]
      );
      notionInProgress = pages.map(extractProject);
    } catch (error) {
      console.error('Error fetching in-progress projects from Notion:', error);
    }
  } else {
    console.warn('NOTION_PROJECTS_DATABASE_ID not set');
  }

  const projectMap = new Map<string, Project>();
  for (const project of notionInProgress) {
    projectMap.set(project.slug, project);
  }
  for (const project of localInProgress) {
    projectMap.set(project.slug, project);
  }

  return Array.from(projectMap.values());
}

// Get featured projects (merges Postgres + Notion)
export async function getFeaturedProjects(): Promise<Project[]> {
  const allProjects = await getProjects();
  return allProjects.filter((project) => project.featured);
}

// Get project by slug (checks Postgres first, parses markdown content, falls back to Notion)
export async function getProjectBySlug(slug: string): Promise<Project | null> {
  try {
    const dbProjects = await getProjectsFromDB();
    const localRecord = dbProjects.find(
      (record) => record.slug === slug && normalizeProjectStatus(record.status) === 'published'
    );
    if (localRecord) {
      const project = mapRecordToProject(localRecord, true);
      if ((!project.content || project.content.length === 0) && localRecord.notionId) {
        try {
          const blocks = await getPageBlocks(localRecord.notionId);
          project.content = parseBlocks(blocks);
        } catch (notionError) {
          console.error('Error fetching Notion fallback blocks for project:', notionError);
        }
      }
      return project;
    }
  } catch (error) {
    console.error('Error fetching project from DB:', error);
  }

  if (!process.env.NOTION_PROJECTS_DATABASE_ID) {
    return null;
  }

  try {
    const pages = await queryDatabase<PageObjectResponse>(
      process.env.NOTION_PROJECTS_DATABASE_ID,
      {
        and: [
          { property: 'Status', status: { equals: 'Done' } },
          { property: 'Slug', rich_text: { equals: slug } },
        ],
      }
    );

    if (pages.length === 0) return null;

    const project = extractProject(pages[0]);
    const blocks = await getPageBlocks(pages[0].id);
    project.content = parseBlocks(blocks);

    return project;
  } catch (error) {
    console.error('Error fetching project by slug from Notion:', error);
    return null;
  }
}

// Get projects by category (merges Postgres + Notion)
export async function getProjectsByCategory(category: Project['category']): Promise<Project[]> {
  const allProjects = await getProjects();
  return allProjects.filter((project) => project.category === category);
}

// Get all project slugs for static generation
export async function getAllProjectSlugs(): Promise<string[]> {
  const allProjects = await getProjects();
  return allProjects.map((p) => p.slug);
}
