import { db, isDatabaseReady } from '@/lib/db';
import {
  profile,
  heroContent,
  skills,
  certificates,
  aboutSection,
  caseStudies,
  architectureDocs,
  projects,
  nowPages,
  experiences,
  sessions,
  aggregatedBehaviors,
  Profile,
  HeroContent,
  Skill,
  Certificate,
  AboutSection,
  CaseStudyRecord,
  NewCaseStudyRecord,
  ArchitectureDocRecord,
  NewArchitectureDocRecord,
  ProjectRecord,
  NewProjectRecord,
  NowPageRecord,
  NewNowPageRecord,
  ExperienceRecord,
  NewExperienceRecord,
} from '@/lib/db/schema';
import { asc, desc, eq } from 'drizzle-orm';
import { PERSONA_TYPES, PersonaType } from '@/types/persona';
import type { AnalyticsSummary } from '@/lib/contracts/cms';
import { createDatabasePage, updatePage, archivePage } from '@/lib/notion/client';
import { slugify } from '@/lib/utils';
import { randomUUID } from 'crypto';

export { revalidatePortfolioPaths, DEFAULT_PORTFOLIO_PATHS } from './revalidation';

// ============================================
// DEFAULT FALLBACKS (clean, verified copy)
// ============================================

const DEFAULT_PROFILE: Omit<Profile, 'id' | 'updatedAt'> = {
  name: 'Sam Adrian',
  email: 'itsmesamuel.2007@gmail.com',
  bio: 'Full-stack developer building adaptive web platforms, AI systems, and interactive 3D experiences.',
  shortBio: 'Full-stack engineer crafting adaptive web and AI systems.',
  profileImageUrl: null,
  resumeUrl: null,
  socialLinks: {
    github: 'https://github.com/X-TheFox',
    linkedin: 'https://linkedin.com',
    twitter: 'https://twitter.com',
  },
  location: 'Chennai, IN',
  available: true,
};

const DEFAULT_HERO_CONTENT: Record<PersonaType, Omit<HeroContent, 'id' | 'updatedAt'>> = {
  recruiter: {
    persona: 'recruiter',
    headline: 'Full-Stack Software Engineer',
    subheadline: 'Shipping production web platforms, AI workflows, and scalable architectures. Open to new opportunities.',
    ctaText: 'Download Resume',
    ctaHref: '/resume.pdf',
    secondaryCtaText: 'View Experience',
    secondaryCtaHref: '#experience',
    accentColor: 'from-blue-600 to-blue-500',
    showStats: true,
  },
  engineer: {
    persona: 'engineer',
    headline: 'Code. Architect. Ship.',
    subheadline: 'TypeScript, Next.js, Postgres, and systems engineering focused on clarity and performance.',
    ctaText: 'View GitHub',
    ctaHref: 'https://github.com/X-TheFox',
    secondaryCtaText: 'Tech Stack',
    secondaryCtaHref: '#skills',
    accentColor: 'from-green-600 to-green-500',
    showStats: false,
  },
  designer: {
    persona: 'designer',
    headline: 'Design + Engineering',
    subheadline: 'Bridging expressive editorial interfaces, physical motion, and resilient frontend code.',
    ctaText: 'View Portfolio',
    ctaHref: '#projects',
    secondaryCtaText: 'Case Studies',
    secondaryCtaHref: '/case-studies',
    accentColor: 'from-purple-600 to-purple-500',
    showStats: false,
  },
  cto: {
    persona: 'cto',
    headline: 'Systems & Architecture',
    subheadline: 'Designing reliable multi-surface products from data modeling and AI pipelines to deployment.',
    ctaText: 'Schedule a Call',
    ctaHref: '/intake',
    secondaryCtaText: 'View Case Studies',
    secondaryCtaHref: '/case-studies',
    accentColor: 'from-amber-600 to-amber-500',
    showStats: true,
  },
  gamer: {
    persona: 'gamer',
    headline: 'Interactive & Real-Time Web',
    subheadline: 'Building WebGL shaders, game mechanics, and responsive real-time experiences.',
    ctaText: 'Play Demos',
    ctaHref: '/projects?category=game',
    secondaryCtaText: 'View Projects',
    secondaryCtaHref: '/projects',
    accentColor: 'from-red-600 to-red-500',
    showStats: false,
  },
  curious: {
    persona: 'curious',
    headline: 'Welcome',
    subheadline: 'Developer, builder, and systems explorer. Browse projects, architecture notes, and experiments.',
    ctaText: 'Explore Projects',
    ctaHref: '#projects',
    secondaryCtaText: 'About Me',
    secondaryCtaHref: '#about',
    accentColor: 'from-zinc-600 to-zinc-500',
    showStats: false,
  },
};

const DEFAULT_ABOUT: Omit<AboutSection, 'id' | 'updatedAt'> = {
  title: 'About Me',
  content: `I'm a full-stack developer focused on building resilient web systems, applied AI tools, and expressive interactive interfaces.

Across frontend architecture, Postgres data pipelines, and real-time 3D rendering, I care about turning complex technical problems into clear, responsive software.`,
  highlights: [
    { label: 'Focus', value: 'Full-Stack & AI', icon: 'layers' },
    { label: 'Architecture', value: 'Next.js & Postgres', icon: 'server' },
    { label: 'Craft', value: '3D & Motion UI', icon: 'code' },
  ],
  showTimeline: false,
};

// ============================================
// CMS DATA GETTERS
// ============================================

export async function getProfile(): Promise<Profile> {
  if (!isDatabaseReady()) {
    return {
      id: 'default',
      ...DEFAULT_PROFILE,
      updatedAt: new Date(),
    } as Profile;
  }

  try {
    const result = await db.select().from(profile).limit(1);

    if (result.length === 0) {
      return {
        id: 'default',
        ...DEFAULT_PROFILE,
        updatedAt: new Date(),
      } as Profile;
    }

    return result[0];
  } catch (error) {
    console.error('Error fetching profile:', error);
    return {
      id: 'default',
      ...DEFAULT_PROFILE,
      updatedAt: new Date(),
    } as Profile;
  }
}

export async function getHeroContent(persona: PersonaType): Promise<HeroContent> {
  const fallback = {
    id: 'default',
    ...DEFAULT_HERO_CONTENT[persona],
    updatedAt: new Date(),
  } as HeroContent;

  if (!isDatabaseReady()) {
    return fallback;
  }

  try {
    const result = await db
      .select()
      .from(heroContent)
      .where(eq(heroContent.persona, persona))
      .limit(1);

    if (result.length === 0) {
      return fallback;
    }

    return result[0];
  } catch (error) {
    console.error('Error fetching hero content:', error);
    return fallback;
  }
}

export async function getAllHeroContent(): Promise<Record<PersonaType, HeroContent>> {
  const result: Record<string, HeroContent> = {};

  for (const persona of PERSONA_TYPES) {
    result[persona] = await getHeroContent(persona);
  }

  return result as Record<PersonaType, HeroContent>;
}

export async function getSkills(): Promise<Skill[]> {
  if (!isDatabaseReady()) {
    return [];
  }

  try {
    return await db
      .select()
      .from(skills)
      .orderBy(skills.sortOrder);
  } catch (error) {
    console.error('Error fetching skills:', error);
    return [];
  }
}

export async function getCertificates(): Promise<Certificate[]> {
  if (!isDatabaseReady()) {
    return [];
  }

  try {
    return await db
      .select()
      .from(certificates)
      .orderBy(certificates.sortOrder);
  } catch (error) {
    console.error('Error fetching certificates:', error);
    return [];
  }
}

export async function getAbout(): Promise<AboutSection> {
  const fallback = {
    id: 'default',
    ...DEFAULT_ABOUT,
    updatedAt: new Date(),
  } as AboutSection;

  if (!isDatabaseReady()) {
    return fallback;
  }

  try {
    const result = await db.select().from(aboutSection).limit(1);

    if (result.length === 0) {
      return fallback;
    }

    return result[0];
  } catch (error) {
    console.error('Error fetching about section:', error);
    return fallback;
  }
}

// ============================================
// CMS DATA SETTERS (for admin)
// ============================================

export async function updateProfile(data: Partial<Profile>): Promise<Profile | null> {
  if (!isDatabaseReady()) return null;

  try {
    const existing = await db.select().from(profile).limit(1);
    const dataWithoutId = { ...data } as Partial<Profile>;
    delete dataWithoutId.id;

    if (existing.length === 0) {
      const result = await db
        .insert(profile)
        .values({ ...dataWithoutId, updatedAt: new Date() })
        .returning();
      return result[0];
    }

    const result = await db
      .update(profile)
      .set({ ...dataWithoutId, updatedAt: new Date() })
      .where(eq(profile.id, existing[0].id))
      .returning();

    return result[0];
  } catch (error) {
    console.error('Error updating profile:', error);
    return null;
  }
}

export async function updateHeroContent(
  persona: PersonaType,
  data: Partial<HeroContent>
): Promise<HeroContent | null> {
  if (!isDatabaseReady()) return null;

  try {
    const existing = await db
      .select()
      .from(heroContent)
      .where(eq(heroContent.persona, persona))
      .limit(1);
    const cleanData = { ...data };
    delete cleanData.id;

    if (existing.length === 0) {
      const result = await db
        .insert(heroContent)
        .values({
          ...DEFAULT_HERO_CONTENT[persona],
          ...cleanData,
          persona,
          updatedAt: new Date(),
        })
        .returning();
      return result[0];
    }

    const result = await db
      .update(heroContent)
      .set({
        ...cleanData,
        updatedAt: new Date(),
      })
      .where(eq(heroContent.id, existing[0].id))
      .returning();

    return result[0];
  } catch (error) {
    console.error('Error updating hero content:', error);
    return null;
  }
}

export async function updateAbout(data: Partial<AboutSection>): Promise<AboutSection | null> {
  if (!isDatabaseReady()) return null;

  try {
    const existing = await db.select().from(aboutSection).limit(1);

    if (existing.length === 0) {
      const aboutData = { ...DEFAULT_ABOUT, ...data } as Partial<AboutSection>;
      delete aboutData.id;
      const result = await db
        .insert(aboutSection)
        .values({ ...aboutData, updatedAt: new Date() })
        .returning();
      return result[0];
    }

    const cleanData = { ...data };
    delete cleanData.id;
    const result = await db
      .update(aboutSection)
      .set({ ...cleanData, updatedAt: new Date() })
      .where(eq(aboutSection.id, existing[0].id))
      .returning();

    return result[0];
  } catch (error) {
    console.error('Error updating about section:', error);
    return null;
  }
}

export async function addSkill(
  data: Omit<Skill, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Skill | null> {
  if (!isDatabaseReady()) return null;

  try {
    const result = await db
      .insert(skills)
      .values({ ...data, source: 'local', createdAt: new Date(), updatedAt: new Date() })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Error adding skill:', error);
    return null;
  }
}

export async function deleteSkill(id: string): Promise<boolean> {
  if (!isDatabaseReady()) return false;

  try {
    await db.delete(skills).where(eq(skills.id, id));
    return true;
  } catch (error) {
    console.error('Error deleting skill:', error);
    return false;
  }
}

export async function updateSkill(
  id: string,
  data: Partial<Omit<Skill, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<Skill | null> {
  if (!isDatabaseReady()) return null;

  try {
    const result = await db
      .update(skills)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(skills.id, id))
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error updating skill:', error);
    return null;
  }
}

export async function addCertificate(
  data: Omit<Certificate, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Certificate | null> {
  if (!isDatabaseReady()) return null;

  try {
    const result = await db
      .insert(certificates)
      .values({ ...data, source: 'local', createdAt: new Date(), updatedAt: new Date() })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Error adding certificate:', error);
    return null;
  }
}

export async function updateCertificate(
  id: string,
  data: Partial<Omit<Certificate, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<Certificate | null> {
  if (!isDatabaseReady()) return null;

  try {
    const result = await db
      .update(certificates)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(certificates.id, id))
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error updating certificate:', error);
    return null;
  }
}

export async function deleteCertificate(id: string): Promise<boolean> {
  if (!isDatabaseReady()) return false;

  try {
    await db.delete(certificates).where(eq(certificates.id, id));
    return true;
  } catch (error) {
    console.error('Error deleting certificate:', error);
    return false;
  }
}

// ============================================
// EXPERIENCES (Postgres CRUD)
// ============================================

async function resolveUniqueExperienceSlug(baseSlug: string): Promise<string> {
  const existing = await db
    .select({ id: experiences.id })
    .from(experiences)
    .where(eq(experiences.slug, baseSlug))
    .limit(1);

  if (existing.length === 0) {
    return baseSlug;
  }

  return `${baseSlug.slice(0, 130)}-${randomUUID().slice(0, 6)}`;
}

export async function getExperiences(): Promise<ExperienceRecord[]> {
  if (!isDatabaseReady()) return [];

  try {
    return await db
      .select()
      .from(experiences)
      .orderBy(asc(experiences.sortOrder), desc(experiences.createdAt));
  } catch (error) {
    console.error('Error fetching experiences:', error);
    return [];
  }
}

export async function addExperience(
  data: Omit<NewExperienceRecord, 'id' | 'slug' | 'createdAt' | 'updatedAt'> & { slug?: string }
): Promise<ExperienceRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    const baseSlug = data.slug
      ? slugify(data.slug, 'experience')
      : slugify(`${data.company}-${data.role}-${data.period}`, 'experience');
    const uniqueSlug = await resolveUniqueExperienceSlug(baseSlug);

    const rest = { ...data };
    delete rest.slug;
    const result = await db
      .insert(experiences)
      .values({
        ...rest,
        slug: uniqueSlug,
        source: rest.source || 'local',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error adding experience:', error);
    return null;
  }
}

export async function updateExperience(
  id: string,
  data: Partial<Omit<ExperienceRecord, 'id' | 'createdAt'>>
): Promise<ExperienceRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    const cleanData = { ...data } as Partial<ExperienceRecord>;
    delete cleanData.id;
    delete cleanData.createdAt;
    const result = await db
      .update(experiences)
      .set({ ...cleanData, updatedAt: new Date() })
      .where(eq(experiences.id, id))
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error updating experience:', error);
    return null;
  }
}

export async function deleteExperience(id: string): Promise<boolean> {
  if (!isDatabaseReady()) return false;

  try {
    const deleted = await db
      .delete(experiences)
      .where(eq(experiences.id, id))
      .returning({ id: experiences.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Error deleting experience:', error);
    return false;
  }
}

// ============================================
// PROJECTS (Postgres CRUD + Notion Archive Sync)
// ============================================

export async function getProjectsFromDB(): Promise<ProjectRecord[]> {
  if (!isDatabaseReady()) return [];

  try {
    return await db
      .select()
      .from(projects)
      .orderBy(asc(projects.sortOrder), desc(projects.updatedAt));
  } catch (error) {
    console.error('Error fetching projects from DB:', error);
    return [];
  }
}

export async function addProject(
  data: Omit<NewProjectRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<ProjectRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    const result = await db
      .insert(projects)
      .values({
        ...data,
        slug: slugify(data.slug || data.title, 'project'),
        source: data.source || 'local',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error adding project:', error);
    return null;
  }
}

export async function updateProject(
  id: string,
  data: Partial<Omit<ProjectRecord, 'id' | 'createdAt'>>
): Promise<ProjectRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    const cleanData = { ...data } as Partial<ProjectRecord>;
    delete cleanData.id;
    delete cleanData.createdAt;
    const result = await db
      .update(projects)
      .set({ ...cleanData, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error updating project:', error);
    return null;
  }
}

export async function deleteProject(id: string): Promise<boolean> {
  if (!isDatabaseReady()) return false;

  try {
    const existing = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    if (existing.length === 0) {
      return false;
    }

    if (existing[0].notionId) {
      try {
        await archivePage(existing[0].notionId);
      } catch (notionError) {
        console.error('Error archiving project in Notion:', notionError);
      }
    }

    await db.delete(projects).where(eq(projects.id, id));
    return true;
  } catch (error) {
    console.error('Error deleting project:', error);
    return false;
  }
}

// ============================================
// NOW PAGES (Postgres CRUD + Notion Archive Sync)
// ============================================

export async function getNowPagesFromDB(): Promise<NowPageRecord[]> {
  if (!isDatabaseReady()) return [];

  try {
    return await db
      .select()
      .from(nowPages)
      .orderBy(asc(nowPages.sortOrder), desc(nowPages.updatedAt));
  } catch (error) {
    console.error('Error fetching now pages from DB:', error);
    return [];
  }
}

export async function addNowPage(
  data: Omit<NewNowPageRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<NowPageRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    const result = await db
      .insert(nowPages)
      .values({
        ...data,
        slug: slugify(data.slug || data.title, 'now-item'),
        source: data.source || 'local',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error adding now page:', error);
    return null;
  }
}

export async function updateNowPage(
  id: string,
  data: Partial<Omit<NowPageRecord, 'id' | 'createdAt'>>
): Promise<NowPageRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    const cleanData = { ...data } as Partial<NowPageRecord>;
    delete cleanData.id;
    delete cleanData.createdAt;
    const result = await db
      .update(nowPages)
      .set({ ...cleanData, updatedAt: new Date() })
      .where(eq(nowPages.id, id))
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error updating now page:', error);
    return null;
  }
}

export async function deleteNowPage(id: string): Promise<boolean> {
  if (!isDatabaseReady()) return false;

  try {
    const existing = await db.select().from(nowPages).where(eq(nowPages.id, id)).limit(1);
    if (existing.length === 0) {
      return false;
    }

    if (existing[0].notionId) {
      try {
        await archivePage(existing[0].notionId);
      } catch (notionError) {
        console.error('Error archiving now page in Notion:', notionError);
      }
    }

    await db.delete(nowPages).where(eq(nowPages.id, id));
    return true;
  } catch (error) {
    console.error('Error deleting now page:', error);
    return false;
  }
}

// ============================================
// ANONYMIZED ANALYTICS SUMMARY (no PII)
// ============================================

function createEmptyAnalyticsSummary(windowDays: number): AnalyticsSummary {
  return {
    totalSessions: 0,
    recentSessionCount: 0,
    windowDays,
    consentCounts: { accepted: 0, declined: 0 },
    personaBreakdown: {
      recruiter: 0,
      engineer: 0,
      designer: 0,
      cto: 0,
      gamer: 0,
      curious: 0,
    },
    unclassifiedCount: 0,
    topHoveredKeywords: [],
    deviceBreakdown: {
      desktop: 0,
      mobile: 0,
      tablet: 0,
    },
    generatedAt: new Date().toISOString(),
  };
}

export async function getAnalyticsSummary(windowDays = 30): Promise<AnalyticsSummary> {
  const safeWindowDays = Math.max(1, Math.min(365, Math.floor(windowDays)));
  const summary = createEmptyAnalyticsSummary(safeWindowDays);

  if (!isDatabaseReady()) {
    return summary;
  }

  try {
    const cutoff = new Date(Date.now() - safeWindowDays * 24 * 60 * 60 * 1000);
    const [sessionRows, behaviorRows] = await Promise.all([
      db
        .select({
          persona: sessions.persona,
          deviceType: sessions.deviceType,
          consentGiven: sessions.consentGiven,
          lastSeen: sessions.lastSeen,
          createdAt: sessions.createdAt,
        })
        .from(sessions),
      db
        .select({
          hoveredKeywords: aggregatedBehaviors.hoveredKeywords,
        })
        .from(aggregatedBehaviors),
    ]);

    summary.totalSessions = sessionRows.length;

    const validPersonas = new Set<string>(PERSONA_TYPES);
    for (const row of sessionRows) {
      const activityTime = row.lastSeen ?? row.createdAt;
      if (activityTime && new Date(activityTime) >= cutoff) {
        summary.recentSessionCount++;
      }

      if (row.consentGiven) {
        summary.consentCounts.accepted++;
      } else {
        summary.consentCounts.declined++;
      }

      if (row.persona && validPersonas.has(row.persona)) {
        const personaKey = row.persona as PersonaType;
        summary.personaBreakdown[personaKey]++;
      } else {
        summary.unclassifiedCount++;
      }

      if (
        row.deviceType === 'desktop' ||
        row.deviceType === 'mobile' ||
        row.deviceType === 'tablet'
      ) {
        summary.deviceBreakdown[row.deviceType]++;
      }
    }

    const keywordCounts = new Map<string, number>();
    for (const row of behaviorRows) {
      if (!Array.isArray(row.hoveredKeywords)) continue;
      for (const rawKeyword of row.hoveredKeywords) {
        if (typeof rawKeyword !== 'string') continue;
        const normalized = rawKeyword.trim().toLowerCase();
        if (!normalized) continue;
        keywordCounts.set(normalized, (keywordCounts.get(normalized) ?? 0) + 1);
      }
    }

    summary.topHoveredKeywords = Array.from(keywordCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([keyword, count]) => ({ keyword, count }));

    summary.generatedAt = new Date().toISOString();
    return summary;
  } catch (error) {
    console.error('Error computing analytics summary:', error);
    return summary;
  }
}

// ============================================
// CASE STUDIES (Synced to Notion)
// ============================================

function buildCaseStudyNotionProperties(data: Partial<NewCaseStudyRecord>) {
  const properties: Record<string, unknown> = {};

  if (data.title) {
    properties['Name'] = { title: [{ text: { content: data.title } }] };
  }
  if (data.slug) {
    properties['Slug'] = { rich_text: [{ text: { content: data.slug } }] };
  }
  if (data.description) {
    properties['Description'] = { rich_text: [{ text: { content: data.description } }] };
  }
  if (data.client) {
    properties['Client'] = { rich_text: [{ text: { content: data.client } }] };
  }
  if (data.industry) {
    properties['Industry'] = { select: { name: data.industry.charAt(0).toUpperCase() + data.industry.slice(1) } };
  }
  if (data.type) {
    const typeTitle = data.type.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    properties['Type'] = { select: { name: typeTitle } };
  }
  if (data.featured !== undefined) {
    properties['Featured'] = { checkbox: data.featured };
  }
  if (data.pdfUrl) {
    properties['PDF URL'] = { url: data.pdfUrl };
  }
  if (data.coverImage) {
    properties['Cover'] = { url: data.coverImage };
  }
  if (data.relatedProjectId) {
    properties['Related Project'] = { rich_text: [{ text: { content: data.relatedProjectId } }] };
  }
  if (data.tags && Array.isArray(data.tags)) {
    properties['Tags'] = { multi_select: (data.tags as string[]).map((tag) => ({ name: tag })) };
  }
  if (data.date) {
    properties['Date'] = { date: { start: data.date } };
  }
  properties['Status'] = { status: { name: 'Done' } };

  return properties;
}

export async function getCaseStudiesFromDB(): Promise<CaseStudyRecord[]> {
  if (!isDatabaseReady()) return [];

  try {
    return await db
      .select()
      .from(caseStudies)
      .orderBy(caseStudies.sortOrder);
  } catch (error) {
    console.error('Error fetching case studies:', error);
    return [];
  }
}

export async function addCaseStudy(
  data: Omit<NewCaseStudyRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<CaseStudyRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    let notionId: string | null = null;
    if (process.env.NOTION_CASE_STUDIES_DATABASE_ID) {
      try {
        const properties = buildCaseStudyNotionProperties(data);
        const notionPage = await createDatabasePage(
          process.env.NOTION_CASE_STUDIES_DATABASE_ID,
          properties
        );
        notionId = notionPage.id;
      } catch (notionError) {
        console.error('Error creating case study in Notion:', notionError);
      }
    }

    const result = await db
      .insert(caseStudies)
      .values({
        ...data,
        source: notionId ? 'notion' : 'local',
        notionId,
        updatedAt: new Date(),
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Error adding case study:', error);
    return null;
  }
}

export async function updateCaseStudy(
  id: string,
  data: Partial<Omit<CaseStudyRecord, 'id' | 'createdAt'>>
): Promise<CaseStudyRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    const existing = await db.select().from(caseStudies).where(eq(caseStudies.id, id)).limit(1);

    if (existing.length > 0 && existing[0].notionId) {
      try {
        const properties = buildCaseStudyNotionProperties(data as Partial<NewCaseStudyRecord>);
        await updatePage(existing[0].notionId, properties);
      } catch (notionError) {
        console.error('Error updating case study in Notion:', notionError);
      }
    }

    const result = await db
      .update(caseStudies)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(caseStudies.id, id))
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error updating case study:', error);
    return null;
  }
}

export async function deleteCaseStudy(id: string): Promise<boolean> {
  if (!isDatabaseReady()) return false;

  try {
    const existing = await db.select().from(caseStudies).where(eq(caseStudies.id, id)).limit(1);

    if (existing.length > 0 && existing[0].notionId) {
      try {
        await archivePage(existing[0].notionId);
      } catch (notionError) {
        console.error('Error archiving case study in Notion:', notionError);
      }
    }

    await db.delete(caseStudies).where(eq(caseStudies.id, id));
    return true;
  } catch (error) {
    console.error('Error deleting case study:', error);
    return false;
  }
}

// ============================================
// ARCHITECTURE DOCS (Synced to Notion)
// ============================================

function buildArchitectureNotionProperties(data: Partial<NewArchitectureDocRecord>) {
  const properties: Record<string, unknown> = {};

  if (data.title) {
    properties['Name'] = { title: [{ text: { content: data.title } }] };
  }
  if (data.slug) {
    properties['Slug'] = { rich_text: [{ text: { content: data.slug } }] };
  }
  if (data.description) {
    properties['Description'] = { rich_text: [{ text: { content: data.description } }] };
  }
  if (data.type) {
    const typeTitle = data.type.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    properties['Type'] = { select: { name: typeTitle } };
  }
  if (data.featured !== undefined) {
    properties['Featured'] = { checkbox: data.featured };
  }
  if (data.diagramUrl) {
    properties['Diagram URL'] = { url: data.diagramUrl };
  }
  if (data.coverImage) {
    properties['Cover'] = { url: data.coverImage };
  }
  if (data.relatedProjectId) {
    properties['Related Project'] = { rich_text: [{ text: { content: data.relatedProjectId } }] };
  }
  if (data.techStack && Array.isArray(data.techStack)) {
    properties['Tech Stack'] = { multi_select: (data.techStack as string[]).map((tech) => ({ name: tech })) };
  }
  properties['Status'] = { status: { name: 'Done' } };

  return properties;
}

export async function getArchitectureDocsFromDB(): Promise<ArchitectureDocRecord[]> {
  if (!isDatabaseReady()) return [];

  try {
    return await db
      .select()
      .from(architectureDocs)
      .orderBy(architectureDocs.sortOrder);
  } catch (error) {
    console.error('Error fetching architecture docs:', error);
    return [];
  }
}

export async function addArchitectureDoc(
  data: Omit<NewArchitectureDocRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<ArchitectureDocRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    let notionId: string | null = null;
    if (process.env.NOTION_ARCHITECTURE_DATABASE_ID) {
      try {
        const properties = buildArchitectureNotionProperties(data);
        const notionPage = await createDatabasePage(
          process.env.NOTION_ARCHITECTURE_DATABASE_ID,
          properties
        );
        notionId = notionPage.id;
      } catch (notionError) {
        console.error('Error creating architecture doc in Notion:', notionError);
      }
    }

    const result = await db
      .insert(architectureDocs)
      .values({
        ...data,
        source: notionId ? 'notion' : 'local',
        notionId,
        updatedAt: new Date(),
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Error adding architecture doc:', error);
    return null;
  }
}

export async function updateArchitectureDoc(
  id: string,
  data: Partial<Omit<ArchitectureDocRecord, 'id' | 'createdAt'>>
): Promise<ArchitectureDocRecord | null> {
  if (!isDatabaseReady()) return null;

  try {
    const existing = await db.select().from(architectureDocs).where(eq(architectureDocs.id, id)).limit(1);

    if (existing.length > 0 && existing[0].notionId) {
      try {
        const properties = buildArchitectureNotionProperties(data as Partial<NewArchitectureDocRecord>);
        await updatePage(existing[0].notionId, properties);
      } catch (notionError) {
        console.error('Error updating architecture doc in Notion:', notionError);
      }
    }

    const result = await db
      .update(architectureDocs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(architectureDocs.id, id))
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Error updating architecture doc:', error);
    return null;
  }
}

export async function deleteArchitectureDoc(id: string): Promise<boolean> {
  if (!isDatabaseReady()) return false;

  try {
    const existing = await db.select().from(architectureDocs).where(eq(architectureDocs.id, id)).limit(1);

    if (existing.length > 0 && existing[0].notionId) {
      try {
        await archivePage(existing[0].notionId);
      } catch (notionError) {
        console.error('Error archiving architecture doc in Notion:', notionError);
      }
    }

    await db.delete(architectureDocs).where(eq(architectureDocs.id, id));
    return true;
  } catch (error) {
    console.error('Error deleting architecture doc:', error);
    return false;
  }
}

// ============================================
// SYNC LOCAL TO NOTION
// ============================================

export async function syncLocalCaseStudiesToNotion(): Promise<{ synced: number; errors: number }> {
  if (!isDatabaseReady() || !process.env.NOTION_CASE_STUDIES_DATABASE_ID) {
    return { synced: 0, errors: 0 };
  }

  let synced = 0;
  let errors = 0;

  try {
    const localStudies = await db
      .select()
      .from(caseStudies)
      .where(eq(caseStudies.source, 'local'));

    for (const study of localStudies) {
      if (study.notionId) continue;

      try {
        const properties = buildCaseStudyNotionProperties(study);
        const notionPage = await createDatabasePage(
          process.env.NOTION_CASE_STUDIES_DATABASE_ID!,
          properties
        );

        await db
          .update(caseStudies)
          .set({ notionId: notionPage.id, source: 'notion' })
          .where(eq(caseStudies.id, study.id));

        synced++;
      } catch (error) {
        console.error(`Error syncing case study ${study.slug} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error('Error syncing case studies to Notion:', error);
  }

  return { synced, errors };
}

export async function syncLocalArchitectureToNotion(): Promise<{ synced: number; errors: number }> {
  if (!isDatabaseReady() || !process.env.NOTION_ARCHITECTURE_DATABASE_ID) {
    return { synced: 0, errors: 0 };
  }

  let synced = 0;
  let errors = 0;

  try {
    const localDocs = await db
      .select()
      .from(architectureDocs)
      .where(eq(architectureDocs.source, 'local'));

    for (const doc of localDocs) {
      if (doc.notionId) continue;

      try {
        const properties = buildArchitectureNotionProperties(doc);
        const notionPage = await createDatabasePage(
          process.env.NOTION_ARCHITECTURE_DATABASE_ID!,
          properties
        );

        await db
          .update(architectureDocs)
          .set({ notionId: notionPage.id, source: 'notion' })
          .where(eq(architectureDocs.id, doc.id));

        synced++;
      } catch (error) {
        console.error(`Error syncing architecture doc ${doc.slug} to Notion:`, error);
        errors++;
      }
    }
  } catch (error) {
    console.error('Error syncing architecture docs to Notion:', error);
  }

  return { synced, errors };
}

// Export defaults for components that need them
export { DEFAULT_PROFILE, DEFAULT_HERO_CONTENT, DEFAULT_ABOUT };
