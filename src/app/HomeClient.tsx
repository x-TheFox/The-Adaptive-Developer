'use client';

import { useEffect, useMemo } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { PersonaType } from '@/types/persona';
import type { Project } from '@/lib/notion/projects';
import type { CaseStudy } from '@/lib/notion/case-studies';
import type { ArchitectureDoc } from '@/lib/notion/architecture';
import { usePersona } from '@/hooks/usePersona';
import { ScrollMinimap, type MinimapSection } from '@/components/navigation/ScrollMinimap';
import {
  About,
  Architecture,
  CaseStudies,
  Certificates,
  Contact,
  Experience,
  Footer,
  Hero,
  ProjectsGrid,
  Skills,
  type AboutData,
  type CertificateData,
  type ExperienceData,
  type HeroContentData,
  type ProfileData,
  type SkillData,
} from '@/components/sections';

type SectionKey =
  | 'hero'
  | 'experience'
  | 'about'
  | 'projects'
  | 'architecture'
  | 'case-studies'
  | 'skills'
  | 'certificates'
  | 'contact';

const SECTION_LABELS: Record<SectionKey, string> = {
  hero: 'Top',
  experience: 'Experience',
  about: 'About',
  projects: 'Projects',
  architecture: 'Architecture',
  'case-studies': 'Case Studies',
  skills: 'Skills',
  certificates: 'Credentials',
  contact: 'Contact',
};

const PERSONA_SECTION_ORDER: Record<PersonaType, SectionKey[]> = {
  recruiter: [
    'hero',
    'experience',
    'about',
    'skills',
    'certificates',
    'projects',
    'contact',
  ],
  cto: [
    'hero',
    'experience',
    'architecture',
    'projects',
    'about',
    'case-studies',
    'skills',
    'certificates',
    'contact',
  ],
  engineer: [
    'hero',
    'projects',
    'architecture',
    'skills',
    'experience',
    'about',
    'certificates',
    'contact',
  ],
  designer: [
    'hero',
    'case-studies',
    'projects',
    'about',
    'skills',
    'experience',
    'certificates',
    'contact',
  ],
  gamer: [
    'hero',
    'projects',
    'skills',
    'experience',
    'architecture',
    'about',
    'certificates',
    'contact',
  ],
  curious: [
    'hero',
    'about',
    'projects',
    'experience',
    'architecture',
    'skills',
    'case-studies',
    'certificates',
    'contact',
  ],
};

interface HomeClientProps {
  heroContent: Record<PersonaType, HeroContentData>;
  experiences: ExperienceData[];
  projects: Project[];
  caseStudies: CaseStudy[];
  architectureDocs: ArchitectureDoc[];
  about: AboutData;
  profile: ProfileData;
  skills: SkillData[];
  certificates: CertificateData[];
}

export default function HomeClient({
  heroContent,
  experiences,
  projects,
  caseStudies,
  architectureDocs,
  about,
  profile,
  skills,
  certificates,
}: HomeClientProps) {
  const { persona } = usePersona();

  const sectionOrder = PERSONA_SECTION_ORDER[persona];

  const minimapSections: MinimapSection[] = useMemo(
    () =>
      sectionOrder.map((key) => ({
        id: key,
        label: SECTION_LABELS[key],
      })),
    [sectionOrder]
  );

  // Recalculate ScrollTrigger positions cleanly whenever persona reorders sections
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    gsap.registerPlugin(ScrollTrigger);
    const raf = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [persona]);

  const sections: Record<SectionKey, React.ReactNode> = {
    hero: <Hero key="hero" heroContent={heroContent} profile={profile} />,
    experience: <Experience key="experience" experiences={experiences} />,
    about: (
      <About
        key="about"
        title={about.title || 'About'}
        content={about.content || ''}
        highlights={about.highlights || []}
        profile={profile}
      />
    ),
    projects: <ProjectsGrid key="projects" projects={projects} />,
    architecture: <Architecture key="architecture" docs={architectureDocs} />,
    'case-studies': <CaseStudies key="case-studies" caseStudies={caseStudies} />,
    skills: <Skills key="skills" skills={skills} />,
    certificates: <Certificates key="certificates" certificates={certificates} />,
    contact: <Contact key="contact" email={profile.email || undefined} />,
  };

  return (
    <div className="relative">
      <ScrollMinimap sections={minimapSections} />

      <div>
        {sectionOrder.map((key) => sections[key])}
        <Footer profile={profile} />
      </div>
    </div>
  );
}
