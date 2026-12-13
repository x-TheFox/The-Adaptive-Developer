import { z } from 'zod';
import { PERSONA_TYPES } from '@/types/persona';
import type { AnalyticsSummary } from '@/types/behavior';

export type { AnalyticsSummary, AnalyticsKeywordCount } from '@/types/behavior';

const PersonaSchema = z.enum(PERSONA_TYPES);

const SlugSchema = z
  .string()
  .trim()
  .min(1, 'Slug is required')
  .max(160)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Slug may only contain letters, numbers, hyphens, and underscores');

const UrlOrPathSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) => value.startsWith('/') || URL.canParse(value),
    'Must be a valid URL or relative path starting with /'
  );

const HrefSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) => value.startsWith('/') || value.startsWith('#') || URL.canParse(value),
    'Must be a valid URL, anchor (#...), or relative path (/...)'
  );

export const ProfileInputSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email: z.email('Invalid email address').nullable().optional(),
  bio: z.string().max(5000).nullable().optional(),
  shortBio: z.string().max(500).nullable().optional(),
  profileImageUrl: UrlOrPathSchema.nullable().optional(),
  resumeUrl: UrlOrPathSchema.nullable().optional(),
  socialLinks: z.record(z.string(), z.string()).default({}),
  location: z.string().max(120).nullable().optional(),
  available: z.boolean().default(true),
});
export type ProfileInput = z.infer<typeof ProfileInputSchema>;

export const AboutHighlightSchema = z.object({
  label: z.string().trim().min(1, 'Highlight label is required').max(80),
  value: z.string().trim().min(1, 'Highlight value is required').max(80),
  icon: z.string().max(60).optional(),
});
export type AboutHighlightInput = z.infer<typeof AboutHighlightSchema>;

export const AboutInputSchema = z.object({
  title: z.string().trim().min(1).max(200).nullable().optional(),
  content: z.string().max(20000).nullable().optional(),
  highlights: z.array(AboutHighlightSchema).default([]),
  showTimeline: z.boolean().default(false),
});
export type AboutInput = z.infer<typeof AboutInputSchema>;

export const HeroContentInputSchema = z.object({
  persona: PersonaSchema,
  headline: z.string().trim().min(1, 'Headline is required').max(200),
  subheadline: z.string().trim().min(1, 'Subheadline is required').max(1000),
  ctaText: z.string().trim().max(80).nullable().optional(),
  ctaHref: HrefSchema.nullable().optional(),
  secondaryCtaText: z.string().trim().max(80).nullable().optional(),
  secondaryCtaHref: HrefSchema.nullable().optional(),
  accentColor: z.string().max(120).nullable().optional(),
  showStats: z.boolean().default(false),
});
export type HeroContentInput = z.infer<typeof HeroContentInputSchema>;

export const ExperienceInputSchema = z.object({
  id: z.string().min(1).optional(),
  company: z.string().trim().min(1, 'Company is required').max(160),
  role: z.string().trim().min(1, 'Role is required').max(160),
  period: z.string().trim().min(1, 'Period is required').max(100),
  description: z.string().max(4000).default(''),
  achievements: z.array(z.string().trim().min(1)).default([]),
  techStack: z.array(z.string().trim().min(1)).default([]),
  teamSize: z.number().int().positive().nullable().optional(),
  location: z.string().max(120).nullable().optional(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  current: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});
export type ExperienceInput = z.infer<typeof ExperienceInputSchema>;

export const ProjectInputSchema = z.object({
  slug: SlugSchema,
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().max(2000).nullable().optional(),
  status: z
    .enum(['Not started', 'In progress', 'Done', 'published', 'draft', 'in-progress'])
    .default('Not started'),
  category: z.string().trim().min(1).max(50).default('other'),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  featured: z.boolean().default(false),
  techStack: z.array(z.string().trim().min(1)).default([]),
  team: z.array(z.string().trim().min(1)).default([]),
  repositoryUrl: UrlOrPathSchema.nullable().optional(),
  coverImage: UrlOrPathSchema.nullable().optional(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  progress: z.number().int().min(0).max(100).default(0),
  content: z.string().max(100000).nullable().optional(),
  sortOrder: z.number().int().default(0),
});
export type ProjectInput = z.infer<typeof ProjectInputSchema>;

export const SkillInputSchema = z.object({
  name: z.string().trim().min(1, 'Skill name is required').max(100),
  level: z.number().int().min(0).max(100).default(50),
  category: z.string().trim().min(1, 'Category is required').max(50),
  years: z.number().int().min(0).max(60).nullable().optional(),
  icon: z.string().max(80).nullable().optional(),
  sortOrder: z.number().int().default(0),
  personas: z.array(z.union([PersonaSchema, z.literal('global')])).default(['global']),
});
export type SkillInput = z.infer<typeof SkillInputSchema>;

export const CertificateInputSchema = z.object({
  name: z.string().trim().min(1, 'Certificate name is required').max(200),
  issuer: z.string().trim().min(1, 'Issuer is required').max(200),
  issueDate: z.string().nullable().optional(),
  expiryDate: z.string().nullable().optional(),
  credentialId: z.string().max(200).nullable().optional(),
  credentialUrl: UrlOrPathSchema.nullable().optional(),
  imageUrl: UrlOrPathSchema.nullable().optional(),
  skills: z.array(z.string().trim().min(1)).default([]),
  featured: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});
export type CertificateInput = z.infer<typeof CertificateInputSchema>;

export const CaseStudyInputSchema = z.object({
  slug: SlugSchema,
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().max(2000).nullable().optional(),
  client: z.string().max(200).nullable().optional(),
  industry: z.enum(['tech', 'finance', 'healthcare', 'retail', 'gaming', 'other']).default('tech'),
  type: z
    .enum(['product-design', 'system-design', 'ux-research', 'branding', 'full-project'])
    .default('full-project'),
  featured: z.boolean().default(false),
  coverImage: UrlOrPathSchema.nullable().optional(),
  pdfUrl: UrlOrPathSchema.nullable().optional(),
  relatedProjectId: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1)).default([]),
  date: z.string().nullable().optional(),
  content: z.string().max(100000).nullable().optional(),
  sortOrder: z.number().int().default(0),
});
export type CaseStudyInput = z.infer<typeof CaseStudyInputSchema>;

export const ArchitectureDocInputSchema = z.object({
  slug: SlugSchema,
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().max(2000).nullable().optional(),
  type: z
    .enum(['system-design', 'infrastructure', 'api-design', 'data-model', 'methodology'])
    .default('system-design'),
  featured: z.boolean().default(false),
  coverImage: UrlOrPathSchema.nullable().optional(),
  diagramUrl: UrlOrPathSchema.nullable().optional(),
  techStack: z.array(z.string().trim().min(1)).default([]),
  relatedProjectId: z.string().nullable().optional(),
  content: z.string().max(100000).nullable().optional(),
  sortOrder: z.number().int().default(0),
});
export type ArchitectureDocInput = z.infer<typeof ArchitectureDocInputSchema>;

export const NowPageInputSchema = z.object({
  slug: SlugSchema,
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().max(2000).nullable().optional(),
  status: z.enum(['Not started', 'In progress', 'Done']).default('In progress'),
  category: z.string().trim().max(50).nullable().optional(),
  content: z.string().max(100000).nullable().optional(),
  sortOrder: z.number().int().default(0),
});
export type NowPageInput = z.infer<typeof NowPageInputSchema>;

export const AnalyticsSummarySchema = z.object({
  totalSessions: z.number().int().nonnegative(),
  recentSessionCount: z.number().int().nonnegative(),
  windowDays: z.number().int().positive(),
  consentCounts: z.object({
    accepted: z.number().int().nonnegative(),
    declined: z.number().int().nonnegative(),
  }),
  personaBreakdown: z.record(PersonaSchema, z.number().int().nonnegative()),
  unclassifiedCount: z.number().int().nonnegative(),
  topHoveredKeywords: z.array(
    z.object({
      keyword: z.string(),
      count: z.number().int().nonnegative(),
    })
  ),
  deviceBreakdown: z.record(z.enum(['desktop', 'mobile', 'tablet']), z.number().int().nonnegative()),
  generatedAt: z.string(),
}) satisfies z.ZodType<AnalyticsSummary>;

export type RevalidateSource = 'cms' | 'mcp' | 'webhook' | 'manual';

export type RevalidatePortfolioFn = (
  paths?: string[],
  source?: RevalidateSource
) => Promise<{ revalidated: boolean; paths: string[] }>;
