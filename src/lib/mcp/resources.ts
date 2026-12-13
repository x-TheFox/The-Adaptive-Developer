import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AnalyticsSummarySchema } from '@/lib/contracts/cms';
import {
  getAbout,
  getAllHeroContent,
  getAnalyticsSummary,
  getArchitectureDocsFromDB,
  getCaseStudiesFromDB,
  getCertificates,
  getExperiences,
  getNowPagesFromDB,
  getProfile,
  getProjectsFromDB,
  getSkills,
} from '@/lib/cms';
import { getArchitectureDocs } from '@/lib/notion/architecture';
import { getCaseStudies } from '@/lib/notion/case-studies';
import { getNowPageData } from '@/lib/notion/now';
import { getProjects } from '@/lib/notion/projects';
import { toJsonSafe } from './helpers';

export const PORTFOLIO_RESOURCE_URIS = [
  'portfolio://profile',
  'portfolio://about',
  'portfolio://heroes',
  'portfolio://projects',
  'portfolio://experiences',
  'portfolio://skills',
  'portfolio://certificates',
  'portfolio://case-studies',
  'portfolio://architecture',
  'portfolio://now',
  'portfolio://analytics',
] as const;

interface PortfolioResourceSpec {
  name: string;
  uri: (typeof PORTFOLIO_RESOURCE_URIS)[number];
  title: string;
  description: string;
  load: () => Promise<unknown>;
}

const PORTFOLIO_RESOURCES: PortfolioResourceSpec[] = [
  {
    name: 'portfolio-profile',
    uri: 'portfolio://profile',
    title: 'Portfolio Profile',
    description: 'Portfolio owner identity, bio, resume/avatar URLs, social links, and availability.',
    load: () => getProfile(),
  },
  {
    name: 'portfolio-about',
    uri: 'portfolio://about',
    title: 'Portfolio About Section',
    description: 'Portfolio About narrative, highlights, and timeline visibility flag.',
    load: () => getAbout(),
  },
  {
    name: 'portfolio-heroes',
    uri: 'portfolio://heroes',
    title: 'Persona Hero Content',
    description: 'Adaptive hero headlines, subheadlines, CTAs, and accent tokens across all 6 personas.',
    load: () => getAllHeroContent(),
  },
  {
    name: 'portfolio-projects',
    uri: 'portfolio://projects',
    title: 'Portfolio Projects',
    description: 'Postgres CMS project records alongside merged published Notion + Postgres projects.',
    load: async () => {
      const [cmsRecords, published] = await Promise.all([getProjectsFromDB(), getProjects()]);
      return {
        cmsCount: cmsRecords.length,
        publishedCount: published.length,
        cmsRecords,
        published,
      };
    },
  },
  {
    name: 'portfolio-experiences',
    uri: 'portfolio://experiences',
    title: 'Work Experiences',
    description: 'Ordered work history entries with roles, achievements, and tech stacks.',
    load: async () => {
      const items = await getExperiences();
      return { count: items.length, items };
    },
  },
  {
    name: 'portfolio-skills',
    uri: 'portfolio://skills',
    title: 'Portfolio Skills',
    description: 'Technical and creative skills with proficiency levels, categories, and persona visibility.',
    load: async () => {
      const items = await getSkills();
      return { count: items.length, items };
    },
  },
  {
    name: 'portfolio-certificates',
    uri: 'portfolio://certificates',
    title: 'Portfolio Certificates',
    description: 'Verified certifications and credentials with issuer and verification URLs.',
    load: async () => {
      const items = await getCertificates();
      return { count: items.length, items };
    },
  },
  {
    name: 'portfolio-case-studies',
    uri: 'portfolio://case-studies',
    title: 'Portfolio Case Studies',
    description: 'Postgres CMS case studies alongside merged Postgres + Notion published case studies.',
    load: async () => {
      const [cmsRecords, published] = await Promise.all([
        getCaseStudiesFromDB(),
        getCaseStudies(),
      ]);
      return {
        cmsCount: cmsRecords.length,
        publishedCount: published.length,
        cmsRecords,
        published,
      };
    },
  },
  {
    name: 'portfolio-architecture',
    uri: 'portfolio://architecture',
    title: 'Portfolio Architecture Docs',
    description:
      'Postgres CMS architecture documents alongside merged Postgres + Notion published docs.',
    load: async () => {
      const [cmsRecords, published] = await Promise.all([
        getArchitectureDocsFromDB(),
        getArchitectureDocs(),
      ]);
      return {
        cmsCount: cmsRecords.length,
        publishedCount: published.length,
        cmsRecords,
        published,
      };
    },
  },
  {
    name: 'portfolio-now',
    uri: 'portfolio://now',
    title: 'Portfolio Now Page',
    description: 'Postgres CMS /now items alongside live merged /now page sections.',
    load: async () => {
      const [cmsRecords, live] = await Promise.all([getNowPagesFromDB(), getNowPageData()]);
      return {
        cmsCount: cmsRecords.length,
        liveSectionCount: live.sections.length,
        cmsRecords,
        live,
      };
    },
  },
  {
    name: 'portfolio-analytics',
    uri: 'portfolio://analytics',
    title: 'Anonymized Visitor Analytics',
    description:
      'Strictly anonymized aggregate session, consent, persona, keyword, and device breakdown (30-day rolling window, no PII).',
    load: async () => {
      const summary = await getAnalyticsSummary(30);
      return AnalyticsSummarySchema.parse(summary);
    },
  },
];

export function registerPortfolioResources(server: McpServer): void {
  for (const spec of PORTFOLIO_RESOURCES) {
    server.registerResource(
      spec.name,
      spec.uri,
      {
        title: spec.title,
        description: spec.description,
        mimeType: 'application/json',
      },
      async (uri) => {
        const data = await spec.load();
        return {
          contents: [
            {
              uri: uri.toString(),
              mimeType: 'application/json',
              text: JSON.stringify(toJsonSafe(data), null, 2),
            },
          ],
        };
      }
    );
  }
}
