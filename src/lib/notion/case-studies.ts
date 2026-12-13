import { PageObjectResponse, RichTextItemResponse } from '@notionhq/client/build/src/api-endpoints';
import { queryDatabase, getPageBlocks, extractPlainText } from './client';
import { parseBlocks, ParsedBlock } from './blocks';
import { parseMarkdownToBlocks } from './markdown';
import { getCaseStudiesFromDB } from '@/lib/cms';

// Case Study data structure
export interface CaseStudy {
  id: string;
  slug: string;
  title: string;
  description: string;
  client?: string;
  industry: 'tech' | 'finance' | 'healthcare' | 'retail' | 'gaming' | 'other';
  type: 'product-design' | 'system-design' | 'ux-research' | 'branding' | 'full-project';
  featured: boolean;
  coverImage?: string;
  pdfUrl?: string;
  relatedProjectId?: string;
  tags: string[];
  date?: string;
  createdAt: string;
  updatedAt: string;
  content?: ParsedBlock[];
}

// Extract case study from Notion page
function extractCaseStudy(page: PageObjectResponse): CaseStudy {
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
  
  const getDate = (prop: unknown): string | undefined => {
    if (prop && typeof prop === 'object' && 'date' in prop) {
      const date = (prop as { date: { start: string } | null }).date;
      return date?.start;
    }
    return undefined;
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

  // Map industry
  const industryRaw = getSelect(props.Industry)?.toLowerCase();
  const industry = ['tech', 'finance', 'healthcare', 'retail', 'gaming', 'other'].includes(industryRaw)
    ? industryRaw as CaseStudy['industry']
    : 'other';

  // Map type
  const typeRaw = getSelect(props.Type)?.toLowerCase().replace(/\s+/g, '-');
  const type = ['product-design', 'system-design', 'ux-research', 'branding', 'full-project'].includes(typeRaw)
    ? typeRaw as CaseStudy['type']
    : 'full-project';

  return {
    id: page.id,
    slug: getRichText(props.Slug) || page.id,
    title: getTitle(props.Name) || getTitle(props.Title) || 'Untitled',
    description: getRichText(props.Description),
    client: getRichText(props.Client) || undefined,
    industry,
    type,
    featured: getCheckbox(props.Featured),
    coverImage: getURL(props.Cover) || (page.cover?.type === 'external' ? page.cover.external.url : page.cover?.type === 'file' ? page.cover.file.url : undefined),
    pdfUrl: getURL(props['PDF URL']) || getURL(props.PDF) || getURL(props.pdf),
    relatedProjectId: getRichText(props['Related Project']) || undefined,
    tags: getMultiSelect(props.Tags),
    date: getDate(props.Date),
    createdAt: page.created_time,
    updatedAt: page.last_edited_time,
  };
}

// Get all published case studies (Status = Done) - merges Notion and local DB
export async function getCaseStudies(): Promise<CaseStudy[]> {
  // Fetch from local database
  let localStudies: CaseStudy[] = [];
  try {
    const dbStudies = await getCaseStudiesFromDB();
    localStudies = dbStudies.map(cs => ({
      id: cs.id,
      slug: cs.slug,
      title: cs.title,
      description: cs.description || '',
      client: cs.client || undefined,
      industry: cs.industry as CaseStudy['industry'],
      type: cs.type as CaseStudy['type'],
      featured: cs.featured || false,
      coverImage: cs.coverImage || undefined,
      pdfUrl: cs.pdfUrl || undefined,
      relatedProjectId: cs.relatedProjectId || undefined,
      tags: (cs.tags as string[]) || [],
      date: cs.date || undefined,
      createdAt: cs.createdAt.toISOString(),
      updatedAt: cs.updatedAt.toISOString(),
    }));
  } catch (error) {
    console.error('Error fetching case studies from DB:', error);
  }

  // Fetch from Notion if configured
  let notionStudies: CaseStudy[] = [];
  if (process.env.NOTION_CASE_STUDIES_DATABASE_ID) {
    try {
      const pages = await queryDatabase<PageObjectResponse>(
        process.env.NOTION_CASE_STUDIES_DATABASE_ID,
        {
          property: 'Status',
          status: { equals: 'Done' },
        },
        [{ property: 'Featured', direction: 'descending' }]
      );
      notionStudies = pages.map(extractCaseStudy);
    } catch (error) {
      console.error('Error fetching case studies from Notion:', error);
    }
  }

  // Merge: local studies first (they override Notion if same slug), then Notion
  const studyMap = new Map<string, CaseStudy>();
  
  // Add Notion studies first
  for (const study of notionStudies) {
    studyMap.set(study.slug, study);
  }
  
  // Add/override with local studies
  for (const study of localStudies) {
    studyMap.set(study.slug, study);
  }

  return Array.from(studyMap.values());
}

// Get featured case studies - merges Notion and local DB
export async function getFeaturedCaseStudies(): Promise<CaseStudy[]> {
  const allStudies = await getCaseStudies();
  return allStudies.filter(cs => cs.featured);
}

// Get case study by slug - checks local DB first, then Notion
export async function getCaseStudyBySlug(slug: string): Promise<CaseStudy | null> {
  // Check local database first
  try {
    const dbStudies = await getCaseStudiesFromDB();
    const localStudy = dbStudies.find(cs => cs.slug === slug);
    if (localStudy) {
      return {
        id: localStudy.id,
        slug: localStudy.slug,
        title: localStudy.title,
        description: localStudy.description || '',
        client: localStudy.client || undefined,
        industry: localStudy.industry as CaseStudy['industry'],
        type: localStudy.type as CaseStudy['type'],
        featured: localStudy.featured || false,
        coverImage: localStudy.coverImage || undefined,
        pdfUrl: localStudy.pdfUrl || undefined,
        relatedProjectId: localStudy.relatedProjectId || undefined,
        tags: (localStudy.tags as string[]) || [],
        date: localStudy.date || undefined,
        createdAt: localStudy.createdAt.toISOString(),
        updatedAt: localStudy.updatedAt.toISOString(),
        // Local entries can have markdown content stored - parse into blocks
        content: localStudy.content ? parseMarkdownToBlocks(localStudy.content) : undefined,
      };
    }
  } catch (error) {
    console.error('Error fetching case study from DB:', error);
  }

  // Check Notion if not found locally
  if (!process.env.NOTION_CASE_STUDIES_DATABASE_ID) {
    return null;
  }

  try {
    const pages = await queryDatabase<PageObjectResponse>(
      process.env.NOTION_CASE_STUDIES_DATABASE_ID,
      {
        and: [
          { property: 'Status', status: { equals: 'Done' } },
          { property: 'Slug', rich_text: { equals: slug } },
        ],
      }
    );

    if (pages.length === 0) return null;

    const caseStudy = extractCaseStudy(pages[0]);
    
    // Get page content
    const blocks = await getPageBlocks(pages[0].id);
    caseStudy.content = parseBlocks(blocks);

    return caseStudy;
  } catch (error) {
    console.error('Error fetching case study by slug:', error);
    return null;
  }
}

// Get case studies by industry
export async function getCaseStudiesByIndustry(industry: CaseStudy['industry']): Promise<CaseStudy[]> {
  if (!process.env.NOTION_CASE_STUDIES_DATABASE_ID) {
    return [];
  }

  try {
    const pages = await queryDatabase<PageObjectResponse>(
      process.env.NOTION_CASE_STUDIES_DATABASE_ID,
      {
        and: [
          { property: 'Status', status: { equals: 'Done' } },
          { property: 'Industry', select: { equals: industry.charAt(0).toUpperCase() + industry.slice(1) } },
        ],
      }
    );

    return pages.map(extractCaseStudy);
  } catch (error) {
    console.error('Error fetching case studies by industry:', error);
    return [];
  }
}

// Get case studies by type
export async function getCaseStudiesByType(type: CaseStudy['type']): Promise<CaseStudy[]> {
  if (!process.env.NOTION_CASE_STUDIES_DATABASE_ID) {
    return [];
  }

  // Convert type back to title case for Notion
  const typeTitle = type.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  try {
    const pages = await queryDatabase<PageObjectResponse>(
      process.env.NOTION_CASE_STUDIES_DATABASE_ID,
      {
        and: [
          { property: 'Status', status: { equals: 'Done' } },
          { property: 'Type', select: { equals: typeTitle } },
        ],
      }
    );

    return pages.map(extractCaseStudy);
  } catch (error) {
    console.error('Error fetching case studies by type:', error);
    return [];
  }
}

// Get all case study slugs for static generation
export async function getAllCaseStudySlugs(): Promise<string[]> {
  const caseStudies = await getCaseStudies();
  return caseStudies.map(cs => cs.slug);
}
