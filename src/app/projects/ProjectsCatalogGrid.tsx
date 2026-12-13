'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Github } from 'lucide-react';
import type { Project } from '@/lib/notion/projects';
import { PERSONA_CONFIGS } from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { ProjectPlaneView } from '@/components/webgl/ProjectPlaneView';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { playFoley } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

interface ProjectsCatalogGridProps {
  featuredProjects: Project[];
  regularProjects: Project[];
}

export function ProjectsCatalogGrid({
  featuredProjects,
  regularProjects,
}: ProjectsCatalogGridProps) {
  const { persona } = usePersona();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const tokens = PERSONA_CONFIGS[persona].tokens;

  return (
    <div className="space-y-14">
      {featuredProjects.length > 0 && (
        <section>
          <div className="mb-6 flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
              Featured Systems
            </h2>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">
              {featuredProjects.length}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {featuredProjects.map((project) => (
              <ProjectCatalogCard
                key={project.id}
                project={project}
                featured
                isHovered={hoveredId === project.id}
                accentColor={tokens.accentPrimary}
                onHoverChange={(hovered) => setHoveredId(hovered ? project.id : null)}
              />
            ))}
          </div>
        </section>
      )}

      {regularProjects.length > 0 && (
        <section>
          {featuredProjects.length > 0 && (
            <div className="mb-6 flex items-center justify-between border-b border-white/[0.06] pb-3">
              <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                Archive
              </h2>
              <span className="font-mono text-xs text-zinc-500 tabular-nums">
                {regularProjects.length}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {regularProjects.map((project) => (
              <ProjectCatalogCard
                key={project.id}
                project={project}
                isHovered={hoveredId === project.id}
                accentColor={tokens.accentPrimary}
                onHoverChange={(hovered) => setHoveredId(hovered ? project.id : null)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

interface ProjectCatalogCardProps {
  project: Project;
  featured?: boolean;
  isHovered: boolean;
  accentColor: string;
  onHoverChange: (hovered: boolean) => void;
}

function ProjectCatalogCard({
  project,
  featured = false,
  isHovered,
  accentColor,
  onHoverChange,
}: ProjectCatalogCardProps) {
  return (
    <article
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0d11] transition-colors',
        'hover:border-[var(--border-accent)]'
      )}
    >
      <Link
        href={`/projects/${project.slug}`}
        onClick={() => playFoley('click')}
        className="block"
      >
        <ProjectPlaneView
          project={project}
          active={featured}
          isHovered={isHovered}
          accentColor={accentColor}
          className="aspect-video w-full border-b border-white/[0.08]"
        />
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <div className="mb-3 flex items-center justify-between gap-2 font-mono text-[11px]">
          <span className="uppercase tracking-wider text-zinc-400">
            {project.category}
          </span>
          {project.featured && (
            <span
              className="rounded-full px-2 py-0.5 text-[10px]"
              style={{
                color: accentColor,
                backgroundColor: 'var(--surface-tint)',
                border: '1px solid var(--border-accent)',
              }}
            >
              Featured
            </span>
          )}
        </div>

        <h3
          className={cn(
            'font-display font-semibold text-white transition-colors group-hover:text-[var(--accent-secondary)]',
            featured ? 'text-2xl' : 'text-lg'
          )}
        >
          <Link href={`/projects/${project.slug}`} onClick={() => playFoley('click')}>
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
            {project.techStack.slice(0, featured ? 5 : 4).map((tech) => (
              <span
                key={tech}
                className="rounded border border-white/[0.08] bg-[#12141b] px-2 py-0.5 font-mono text-[11px] text-zinc-300"
              >
                {tech}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-4 mt-5">
          <Link
            href={`/projects/${project.slug}`}
            onClick={() => playFoley('click')}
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
              className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 transition-colors hover:text-zinc-200"
            >
              <Github className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Source</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
