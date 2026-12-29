import { getProjects } from '@/lib/notion/projects';
import { getCaseStudies } from '@/lib/notion/case-studies';
import { getArchitectureDocs } from '@/lib/notion/architecture';
import {
  getAbout,
  getAllHeroContent,
  getCertificates,
  getExperiences,
  getProfile,
  getSkills,
} from '@/lib/cms';
import { assertDatabaseReachable } from '@/lib/db';
import { PERSONA_TYPES, type PersonaType } from '@/types/persona';
import type {
  AboutData,
  CertificateData,
  ExperienceData,
  HeroContentData,
  HighlightData,
  ProfileData,
  SkillData,
} from '@/components/sections/types';
import HomeClient from './HomeClient';

// ISR with 5-minute revalidation
export const revalidate = 300;

export default async function Home() {
  await assertDatabaseReachable();
  const [
    rawHeroContent,
    rawExperiences,
    projects,
    caseStudies,
    architectureDocs,
    aboutData,
    profileData,
    skillsData,
    certificatesData,
  ] = await Promise.all([
    getAllHeroContent(),
    getExperiences(),
    getProjects(),
    getCaseStudies(),
    getArchitectureDocs(),
    getAbout(),
    getProfile(),
    getSkills(),
    getCertificates(),
  ]);

  const heroContent = PERSONA_TYPES.reduce<Record<PersonaType, HeroContentData>>(
    (acc, persona) => {
      const record = rawHeroContent[persona];
      acc[persona] = {
        persona,
        headline: record.headline,
        subheadline: record.subheadline,
        ctaText: record.ctaText,
        ctaHref: record.ctaHref,
        secondaryCtaText: record.secondaryCtaText,
        secondaryCtaHref: record.secondaryCtaHref,
        accentColor: record.accentColor,
        showStats: record.showStats ?? false,
      };
      return acc;
    },
    {} as Record<PersonaType, HeroContentData>
  );

  const experiences: ExperienceData[] = rawExperiences.map((exp) => ({
    id: exp.id,
    slug: exp.slug,
    company: exp.company,
    role: exp.role,
    period: exp.period,
    location: exp.location,
    startDate: exp.startDate,
    endDate: exp.endDate,
    current: exp.current,
    description: exp.description,
    achievements: Array.isArray(exp.achievements) ? exp.achievements : [],
    techStack: Array.isArray(exp.techStack) ? exp.techStack : [],
    teamSize: exp.teamSize,
    featured: exp.featured,
    sortOrder: exp.sortOrder,
  }));

  const about: AboutData = {
    title: aboutData.title,
    content: aboutData.content,
    highlights: (aboutData.highlights as HighlightData[]) || [],
  };

  const profile: ProfileData = {
    name: profileData.name,
    email: profileData.email,
    bio: profileData.bio,
    shortBio: profileData.shortBio,
    profileImageUrl: profileData.profileImageUrl,
    resumeUrl: profileData.resumeUrl,
    socialLinks: profileData.socialLinks as Record<string, string> | null,
    location: profileData.location,
    available: profileData.available ?? false,
  };

  const skills: SkillData[] = skillsData.map((s) => ({
    id: s.id,
    name: s.name,
    level: s.level ?? 50,
    category: s.category,
    years: s.years,
    icon: s.icon,
    personas: (s.personas as string[]) || ['global'],
  }));

  const certificates: CertificateData[] = certificatesData.map((c) => ({
    id: c.id,
    name: c.name,
    issuer: c.issuer,
    issueDate: c.issueDate,
    expiryDate: c.expiryDate,
    credentialId: c.credentialId,
    credentialUrl: c.credentialUrl,
    imageUrl: c.imageUrl,
    skills: (c.skills as string[]) || [],
    featured: c.featured ?? false,
  }));

  return (
    <HomeClient
      heroContent={heroContent}
      experiences={experiences}
      projects={projects}
      caseStudies={caseStudies}
      architectureDocs={architectureDocs}
      about={about}
      profile={profile}
      skills={skills}
      certificates={certificates}
    />
  );
}
