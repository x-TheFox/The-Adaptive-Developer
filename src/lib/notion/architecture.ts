import { PageObjectResponse, RichTextItemResponse } from '@notionhq/client/build/src/api-endpoints';
import { queryDatabase, getPageBlocks, extractPlainText } from './client';
import { parseBlocks, ParsedBlock } from './blocks';
import { parseMarkdownToBlocks } from './markdown';
import { getArchitectureDocsFromDB } from '@/lib/cms';

// Architecture document data structure
export interface ArchitectureDoc {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: 'system-design' | 'infrastructure' | 'api-design' | 'data-model' | 'methodology';
  featured: boolean;
  coverImage?: string;
  diagramUrl?: string;
  techStack: string[];
  relatedProjectId?: string;
  createdAt: string;
  updatedAt: string;
  content?: ParsedBlock[];
}

// Extract architecture doc from Notion page
function extractArchitectureDoc(page: PageObjectResponse): ArchitectureDoc {
  const props = page.properties;
  
  // Helper to safely extract property values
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
      return (prop as { multi_select: Array<{ name: string }> }).multi_select.map(s => s.name);
    }
    return [];
  };
  
  const getSelect = (prop: unknown): string => {
    if (prop && typeof prop === 'object' && 'select' in prop) {
      return (prop as { select: { name: string } | null }).select?.name ?? '';
    }
    return '';
  };
  
  const getCheckbox = (prop: unknown): boolean => {
    if (prop && typeof prop === 'object' && 'checkbox' in prop) {
      return (prop as { checkbox: boolean }).checkbox;
    }
    return false;
  };

  const getURL = (prop: unknown): string | undefined => {
    if (prop && typeof prop === 'object' && 'url' in prop) {
      return (prop as { url: string | null }).url ?? undefined;
    }
    return undefined;
  };

  // Map type
  const typeRaw = getSelect(props.Type)?.toLowerCase().replace(/\s+/g, '-');
  const type = ['system-design', 'infrastructure', 'api-design', 'data-model', 'methodology'].includes(typeRaw)
    ? typeRaw as ArchitectureDoc['type']
    : 'system-design';

  return {
    id: page.id,
    slug: getRichText(props.Slug) || page.id,
    title: getTitle(props.Name) || getTitle(props.Title) || 'Untitled',
    description: getRichText(props.Description),
    type,
    featured: getCheckbox(props.Featured),
    coverImage: getURL(props.Cover) || (page.cover?.type === 'external' ? page.cover.external.url : page.cover?.type === 'file' ? page.cover.file.url : undefined),
    diagramUrl: getURL(props['Diagram URL']) || getURL(props.Diagram) || getURL(props.diagram),
    techStack: getMultiSelect(props['Tech Stack']),
    relatedProjectId: getRichText(props['Related Project']) || undefined,
    createdAt: page.created_time,
    updatedAt: page.last_edited_time,
  };
}

// Get all published architecture docs (Status = Done) - merges Notion and local DB
export async function getArchitectureDocs(): Promise<ArchitectureDoc[]> {
  // Fetch from local database
  let localDocs: ArchitectureDoc[] = [];
  try {
    const dbDocs = await getArchitectureDocsFromDB();
    localDocs = dbDocs.map(doc => ({
      id: doc.id,
      slug: doc.slug,
      title: doc.title,
      description: doc.description || '',
      type: doc.type as ArchitectureDoc['type'],
      featured: doc.featured || false,
      coverImage: doc.coverImage || undefined,
      diagramUrl: doc.diagramUrl || undefined,
      techStack: (doc.techStack as string[]) || [],
      relatedProjectId: doc.relatedProjectId || undefined,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    }));
  } catch (error) {
    console.error('Error fetching architecture docs from DB:', error);
  }

  // Fetch from Notion if configured
  let notionDocs: ArchitectureDoc[] = [];
  if (process.env.NOTION_ARCHITECTURE_DATABASE_ID) {
    try {
      const pages = await queryDatabase<PageObjectResponse>(
        process.env.NOTION_ARCHITECTURE_DATABASE_ID,
        {
          property: 'Status',
          status: { equals: 'Done' },
        },
        [{ property: 'Featured', direction: 'descending' }]
      );
      notionDocs = pages.map(extractArchitectureDoc);
    } catch (error) {
      console.error('Error fetching architecture docs from Notion:', error);
    }
  }

  // Merge: local docs first (they override Notion if same slug), then Notion
  const docMap = new Map<string, ArchitectureDoc>();
  
  // Add Notion docs first
  for (const doc of notionDocs) {
    docMap.set(doc.slug, doc);
  }
  
  // Add/override with local docs
  for (const doc of localDocs) {
    docMap.set(doc.slug, doc);
  }

  return Array.from(docMap.values());
}

// Get featured architecture docs - merges Notion and local DB
export async function getFeaturedArchitectureDocs(): Promise<ArchitectureDoc[]> {
  const allDocs = await getArchitectureDocs();
  return allDocs.filter(doc => doc.featured);
}

// Get architecture doc by slug - checks local DB first, then Notion
export async function getArchitectureDocBySlug(slug: string): Promise<ArchitectureDoc | null> {
  // Check local database first
  try {
    const dbDocs = await getArchitectureDocsFromDB();
    const localDoc = dbDocs.find(doc => doc.slug === slug);
    if (localDoc) {
      return {
        id: localDoc.id,
        slug: localDoc.slug,
        title: localDoc.title,
        description: localDoc.description || '',
        type: localDoc.type as ArchitectureDoc['type'],
        featured: localDoc.featured || false,
        coverImage: localDoc.coverImage || undefined,
        diagramUrl: localDoc.diagramUrl || undefined,
        techStack: (localDoc.techStack as string[]) || [],
        relatedProjectId: localDoc.relatedProjectId || undefined,
        createdAt: localDoc.createdAt.toISOString(),
        updatedAt: localDoc.updatedAt.toISOString(),
        // Local entries can have markdown content stored - parse into blocks
        content: localDoc.content ? parseMarkdownToBlocks(localDoc.content) : undefined,
      };
    }
  } catch (error) {
    console.error('Error fetching architecture doc from DB:', error);
  }

  // Check Notion if not found locally
  if (!process.env.NOTION_ARCHITECTURE_DATABASE_ID) {
    return null;
  }

  try {
    const pages = await queryDatabase<PageObjectResponse>(
      process.env.NOTION_ARCHITECTURE_DATABASE_ID,
      {
        and: [
          { property: 'Status', status: { equals: 'Done' } },
          { property: 'Slug', rich_text: { equals: slug } },
        ],
      }
    );

    if (pages.length === 0) return null;

    const doc = extractArchitectureDoc(pages[0]);
    
    // Get page content
    const blocks = await getPageBlocks(pages[0].id);
    doc.content = parseBlocks(blocks);

    return doc;
  } catch (error) {
    console.error('Error fetching architecture doc by slug:', error);
    return null;
  }
}

// Get architecture docs by type
export async function getArchitectureDocsByType(type: ArchitectureDoc['type']): Promise<ArchitectureDoc[]> {
  if (!process.env.NOTION_ARCHITECTURE_DATABASE_ID) {
    return [];
  }

  // Convert type back to title case for Notion
  const typeTitle = type.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  try {
    const pages = await queryDatabase<PageObjectResponse>(
      process.env.NOTION_ARCHITECTURE_DATABASE_ID,
      {
        and: [
          { property: 'Status', status: { equals: 'Done' } },
          { property: 'Type', select: { equals: typeTitle } },
        ],
      }
    );

    return pages.map(extractArchitectureDoc);
  } catch (error) {
    console.error('Error fetching architecture docs by type:', error);
    return [];
  }
}

// Get all architecture doc slugs for static generation
export async function getAllArchitectureDocSlugs(): Promise<string[]> {
  const docs = await getArchitectureDocs();
  return docs.map(d => d.slug);
}
