'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Github } from 'lucide-react';
import { PERSONA_CONFIGS, type PersonaType } from '@/types/persona';
import type { Project } from '@/lib/notion/projects';
import { usePersona } from '@/hooks/usePersona';
import { ProjectPlaneView } from '@/components/webgl/ProjectPlaneView';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { playFoley } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

interface ProjectsGridProps {
  projects: Project[];
  className?: string;
}

function sortProjectsForPersona(projects: Project[], persona: PersonaType): Project[] {
  const priorityMap: Record<PersonaType, (project: Project) => number> = {
    recruiter: (p) => (p.featured ? 10 : 0) + (p.category === 'web' ? 5 : 0),
    engineer: (p) => p.techStack.length * 2 + (p.category === 'ai' ? 5 : 0),
    designer: (p) => (p.category === 'design' ? 10 : 0) + (p.coverImage ? 5 : 0),
    cto: (p) =>
      (p.featured ? 10 : 0) + (p.category === 'web' ? 3 : 0) + (p.category === 'ai' ? 3 : 0),
    gamer: (p) =>
      (p.category === 'game' ? 15 : 0) +
      (p.techStack.some(
        (t) => t.toLowerCase().includes('unity') || t.toLowerCase().includes('unreal') || t.toLowerCase().includes('webgl')
      )
        ? 5
        : 0),
    curious: (p) => (p.featured ? 5 : 0),
  };

  return [...projects].sort((a, b) => priorityMap[persona](b) - priorityMap[persona](a));
}

const SECTION_COPY: Record<PersonaType, { title: string; subtitle: string }> = {
  recruiter: {
    title: 'Selected Work',
    subtitle: 'Shipped systems prioritized by business impact and production readiness.',
  },
  engineer: {
    title: 'Engineering Projects',
    subtitle: 'Systems, developer tools, and full-stack platforms ordered by technical depth.',
  },
  designer: {
    title: 'Interactive & Design Work',
    subtitle: 'Visual interfaces, shader prototypes, and crafted digital systems.',
  },
  cto: {
    title: 'Production Systems',
    subtitle: 'End-to-end builds architected for reliability, latency, and maintainability.',
  },
  gamer: {
    title: 'Games & Real-Time Demos',
    subtitle: 'Playable builds, WebGL experiments, and interactive simulations.',
  },
  curious: {
    title: 'Projects',
    subtitle: 'A curated selection of shipped applications and technical experiments.',
  },
};

export function ProjectsGrid({ projects, className }: ProjectsGridProps) {
  const { persona, isAdapting } = usePersona();
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  const personaConfig = PERSONA_CONFIGS[persona];
  const sortedProjects = sortProjectsForPersona(projects, persona).slice(0, 6);
  const copy = SECTION_COPY[persona];

  return (
    <section
      id="projects"
      data-section="projects"
      className={cn(
        'relative border-b border-white/[0.08] py-24 px-6',
        isAdapting && 'opacity-75 transition-opacity duration-200',
        className
      )}
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-12 flex flex-col justify-between gap-4 border-b border-white/[0.06] pb-8 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 font-mono text-xs uppercase tracking-wider text-zinc-500">
              Project Index
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {copy.title}
            </h2>
            <p className="mt-2 max-w-2xl text-base text-zinc-400">{copy.subtitle}</p>
          </div>

          <Link
            href="/projects"
            data-track="projects-view-all"
            onClick={() => playFoley('click')}
            className="inline-flex items-center gap-2 font-mono text-xs text-zinc-300 transition-colors hover:text-white shrink-0"
          >
            <span>View all ({projects.length})</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {sortedProjects.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-12 text-center">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              No projects published yet
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {sortedProjects.map((project) => {
              const isHovered = hoveredSlug === project.slug;
              return (
                <article
                  key={project.id}
                  onMouseEnter={() => setHoveredSlug(project.slug)}
                  onMouseLeave={() => setHoveredSlug(null)}
                  className={cn(
                    'group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0d11] transition-colors',
                    'hover:border-[var(--border-accent)]'
                  )}
                >
                  <Link
                    href={`/projects/${project.slug}`}
                    data-track={`project-${project.slug}`}
                    onClick={() => playFoley('click')}
                    className="block"
                  >
                    <ProjectPlaneView
                      project={project}
                      active={project.featured}
                      isHovered={isHovered}
                      accentColor={personaConfig.tokens.accentPrimary}
                      className="aspect-video w-full border-b border-white/[0.08]"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="mb-3 flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="uppercase tracking-wider text-zinc-400">
                        {project.category}
                      </span>
                      {project.featured && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px]"
                          style={{
                            color: personaConfig.tokens.accentSecondary,
                            backgroundColor: personaConfig.tokens.surfaceTint,
                            border: `1px solid ${personaConfig.tokens.borderAccent}`,
                          }}
                        >
                          Featured
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-semibold text-white transition-colors group-hover:text-[var(--accent-secondary)]">
                      <Link
                        href={`/projects/${project.slug}`}
                        data-track={`project-${project.slug}`}
                      >
                        {project.title}
                      </Link>
                    </h3>

                    <MarkdownRenderer
                      content={project.description}
                      inline
                      className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-400"
                    />

                    {project.techStack.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {project.techStack.slice(0, 4).map((tech) => (
                          <span
                            key={tech}
                            className="rounded border border-white/[0.08] bg-[#12141b] px-2 py-0.5 font-mono text-[11px] text-zinc-300"
                          >
                            {tech}
                          </span>
                        ))}
                        {project.techStack.length > 4 && (
                          <span className="px-1.5 py-0.5 font-mono text-[11px] text-zinc-500">
                            +{project.techStack.length - 4}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-4 mt-5">
                      <Link
                        href={`/projects/${project.slug}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
                      >
                        <span>Inspect project</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>

                      {project.githubUrl && (
                        <a
                          href={project.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${project.title} source repository`}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 transition-colors hover:text-zinc-200"
                        >
                          <Github className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Repo</span>
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
