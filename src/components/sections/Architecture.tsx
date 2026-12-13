'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Code2, Database, ExternalLink, Network, Server, Workflow } from 'lucide-react';
import { PERSONA_CONFIGS, type PersonaType } from '@/types/persona';
import type { ArchitectureDoc } from '@/lib/notion/architecture';
import { usePersona } from '@/hooks/usePersona';
import { ArchitectureFlythrough } from '@/components/webgl/ArchitectureFlythrough';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { playFoley } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

interface ArchitectureProps {
  docs?: ArchitectureDoc[];
  className?: string;
}

const PERSONA_ARCH_COPY: Record<
  PersonaType,
  { title: string; subtitle: string; maxItems: number }
> = {
  recruiter: {
    title: 'System Architecture',
    subtitle: 'Infrastructure blueprints and production architecture patterns.',
    maxItems: 4,
  },
  engineer: {
    title: 'Architecture & Contracts',
    subtitle: 'System topologies, API designs, data models, and trade-off notes.',
    maxItems: 6,
  },
  designer: {
    title: 'Technical Foundation',
    subtitle: 'Underlying systems powering expressive frontend experiences.',
    maxItems: 4,
  },
  cto: {
    title: 'Architecture Portfolio',
    subtitle: 'Scalable distributed designs, infrastructure boundaries, and technical strategy.',
    maxItems: 6,
  },
  gamer: {
    title: 'Engine & Pipeline Notes',
    subtitle: 'Real-time data flows, shader graphs, and runtime constraints.',
    maxItems: 4,
  },
  curious: {
    title: 'Architecture',
    subtitle: 'Interactive topology of how these systems are structured.',
    maxItems: 4,
  },
};

const TYPE_ICONS: Record<ArchitectureDoc['type'], React.ReactNode> = {
  'system-design': <Network className="h-3.5 w-3.5" aria-hidden="true" />,
  infrastructure: <Server className="h-3.5 w-3.5" aria-hidden="true" />,
  'api-design': <Code2 className="h-3.5 w-3.5" aria-hidden="true" />,
  'data-model': <Database className="h-3.5 w-3.5" aria-hidden="true" />,
  methodology: <Workflow className="h-3.5 w-3.5" aria-hidden="true" />,
};

const TYPE_LABELS: Record<ArchitectureDoc['type'], string> = {
  'system-design': 'System Design',
  infrastructure: 'Infrastructure',
  'api-design': 'API Design',
  'data-model': 'Data Model',
  methodology: 'Methodology',
};

export function Architecture({ docs = [], className }: ArchitectureProps) {
  const { persona, isAdapting } = usePersona();
  const [selectedSlug, setSelectedSlug] = useState<string | undefined>(undefined);

  const personaConfig = PERSONA_CONFIGS[persona];
  const copy = PERSONA_ARCH_COPY[persona];
  const displayedDocs = docs.slice(0, copy.maxItems);
  const activeSlug =
    selectedSlug && displayedDocs.some((d) => d.slug === selectedSlug)
      ? selectedSlug
      : displayedDocs[0]?.slug;

  return (
    <section
      id="architecture"
      data-section="architecture"
      className={cn(
        'relative border-b border-white/[0.08] py-24 px-6',
        isAdapting && 'opacity-75 transition-opacity duration-200',
        className
      )}
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-10 flex flex-col justify-between gap-4 border-b border-white/[0.06] pb-8 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 font-mono text-xs uppercase tracking-wider text-zinc-500">
              Topology Flythrough
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {copy.title}
            </h2>
            <p className="mt-2 max-w-2xl text-base text-zinc-400">{copy.subtitle}</p>
          </div>

          <Link
            href="/architecture"
            onClick={() => playFoley('click')}
            className="inline-flex items-center gap-2 font-mono text-xs text-zinc-300 transition-colors hover:text-white shrink-0"
          >
            <span>All docs ({docs.length})</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* 3D Topology Flythrough */}
        <ArchitectureFlythrough
          docs={displayedDocs}
          activeSlug={activeSlug}
          persona={persona}
          accentColor={personaConfig.tokens.accentPrimary}
          onSelectDoc={(slug) => setSelectedSlug(slug)}
          className="mb-8 border-white/[0.08] bg-[#0c0d11]"
        />

        {displayedDocs.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-10 text-center">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              No architecture documents published yet
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {displayedDocs.map((doc) => {
              const isSelected = doc.slug === activeSlug;
              return (
                <article
                  key={doc.id}
                  onMouseEnter={() => setSelectedSlug(doc.slug)}
                  className={cn(
                    'flex flex-col rounded-xl border bg-[#0c0d11] p-5 transition-colors',
                    isSelected
                      ? 'border-[var(--border-accent)]'
                      : 'border-white/[0.08] hover:border-white/[0.18]'
                  )}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                      <span style={{ color: personaConfig.tokens.accentPrimary }}>
                        {TYPE_ICONS[doc.type]}
                      </span>
                      {TYPE_LABELS[doc.type]}
                    </span>
                    {doc.featured && (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                        Featured
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-lg font-semibold text-white">
                    <Link
                      href={`/architecture/${doc.slug}`}
                      onClick={() => playFoley('click')}
                      className="hover:text-[var(--accent-secondary)] transition-colors"
                    >
                      {doc.title}
                    </Link>
                  </h3>

                  <MarkdownRenderer
                    content={doc.description}
                    inline
                    className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-400"
                  />

                  {doc.techStack.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {doc.techStack.slice(0, 4).map((tech) => (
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
                      href={`/architecture/${doc.slug}`}
                      onClick={() => playFoley('click')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
                    >
                      <span>Read spec</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    {doc.diagramUrl && (
                      <a
                        href={doc.diagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 transition-colors hover:text-zinc-200"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        <span>Diagram</span>
                      </a>
                    )}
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

export default Architecture;
