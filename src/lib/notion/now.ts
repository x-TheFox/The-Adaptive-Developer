import { getPageBlocks } from './client';
import { parseBlocks, ParsedBlock } from './blocks';
import { parseMarkdownToBlocks } from './markdown';
import { getInProgressProjects, Project } from './projects';
import { getNowPagesFromDB } from '@/lib/cms';
import type { NowPageRecord } from '@/lib/db/schema';

// Now page section types
export type NowSectionType = 'working-on' | 'learning' | 'goals' | 'vibe';

// Now section data
export interface NowSection {
  id: string;
  type: NowSectionType;
  title: string;
  content: string;
  order: number;
  updatedAt: string;
  blocks?: ParsedBlock[];
  // Additional fields from project
  project?: {
    slug: string;
    category: string;
    techStack: string[];
    progress?: number;
    priority?: string;
  };
}

// Full Now page data
export interface NowPageData {
  sections: NowSection[];
  lastUpdated: string;
}

const VALID_NOW_TYPES = new Set<NowSectionType>(['working-on', 'learning', 'goals', 'vibe']);

function normalizeNowType(category: string | null | undefined): NowSectionType {
  const normalized = (category ?? '').toLowerCase().trim();
  if (VALID_NOW_TYPES.has(normalized as NowSectionType)) {
    return normalized as NowSectionType;
  }
  return 'working-on';
}

function nowRecordToSection(record: NowPageRecord): NowSection {
  return {
    id: record.id,
    type: normalizeNowType(record.category),
    title: record.title,
    content: record.description || '',
    order: record.sortOrder ?? 0,
    updatedAt: record.updatedAt.toISOString(),
    blocks: record.content ? parseMarkdownToBlocks(record.content) : undefined,
  };
}

// Convert in-progress projects to Now sections
function projectToNowSection(project: Project, index: number): NowSection {
  return {
    id: project.id,
    type: 'working-on',
    title: project.title,
    content: project.description,
    order: index,
    updatedAt: project.updatedAt,
    blocks: project.content,
    project: {
      slug: project.slug,
      category: project.category,
      techStack: project.techStack,
      progress: project.progress,
      priority: project.priority,
    },
  };
}

// Get Now page data merging Postgres now_pages + in-progress projects (Postgres overrides on slug match)
export async function getNowPageData(): Promise<NowPageData> {
  try {
    const [inProgressProjects, dbNowPages] = await Promise.all([
      getInProgressProjects(),
      getNowPagesFromDB(),
    ]);

    const sectionMap = new Map<string, NowSection>();

    inProgressProjects.forEach((project, index) => {
      sectionMap.set(project.slug, projectToNowSection(project, index));
    });

    for (const record of dbNowPages) {
      if (record.status !== 'In progress') {
        continue;
      }
      sectionMap.set(record.slug, nowRecordToSection(record));
    }

    const sections = Array.from(sectionMap.values()).sort((a, b) => a.order - b.order);

    if (sections.length === 0) {
      return {
        sections: [],
        lastUpdated: new Date().toISOString(),
      };
    }

    const lastUpdated = sections.reduce((latest, section) => {
      return new Date(section.updatedAt) > new Date(latest)
        ? section.updatedAt
        : latest;
    }, sections[0].updatedAt);

    return {
      sections,
      lastUpdated,
    };
  } catch (error) {
    console.error('Error fetching Now page data:', error);
    return {
      sections: [],
      lastUpdated: new Date().toISOString(),
    };
  }
}

// Get a specific section with full content
export async function getNowSectionWithContent(sectionId: string): Promise<NowSection | null> {
  const { sections } = await getNowPageData();
  const section = sections.find((s) => s.id === sectionId);

  if (!section) return null;

  if (section.blocks && section.blocks.length > 0) {
    return section;
  }

  try {
    const blocks = await getPageBlocks(sectionId);
    section.blocks = parseBlocks(blocks);
  } catch (error) {
    console.error('Error fetching Notion blocks for Now section:', error);
  }

  return section;
}
