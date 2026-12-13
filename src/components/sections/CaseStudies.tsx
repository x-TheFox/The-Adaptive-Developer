'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  Code,
  FileText,
  Layers,
  Palette,
  Search,
} from 'lucide-react';
import { PERSONA_CONFIGS, type PersonaType } from '@/types/persona';
import type { CaseStudy } from '@/lib/notion/case-studies';
import { usePersona } from '@/hooks/usePersona';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { playFoley } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

const PdfViewer = dynamic(
  () => import('@/components/ui/PdfViewer').then((mod) => mod.PdfViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[540px] items-center justify-center rounded-xl border border-white/[0.1] bg-[#0c0d11]">
        <div className="animate-pulse font-mono text-xs text-zinc-400">
          Loading PDF viewer…
        </div>
      </div>
    ),
  }
);

interface CaseStudiesProps {
  caseStudies?: CaseStudy[];
  className?: string;
}

const PERSONA_CS_CONFIG: Record<
  PersonaType,
  {
    title: string;
    subtitle: string;
    showIndustry: boolean;
    showClient: boolean;
    maxItems: number;
  }
> = {
  recruiter: {
    title: 'Case Studies',
    subtitle: 'Product deliveries, cross-functional outcomes, and measurable impact.',
    showIndustry: true,
    showClient: true,
    maxItems: 4,
  },
  engineer: {
    title: 'Technical Case Studies',
    subtitle: 'Deep dives into architecture constraints, migrations, and trade-offs.',
    showIndustry: false,
    showClient: false,
    maxItems: 6,
  },
  designer: {
    title: 'Design Case Studies',
    subtitle: 'Interaction craft, UX research, and design systems in production.',
    showIndustry: false,
    showClient: true,
    maxItems: 6,
  },
  cto: {
    title: 'Strategic Case Studies',
    subtitle: 'Business context, engineering execution, and long-term platform scale.',
    showIndustry: true,
    showClient: true,
    maxItems: 4,
  },
  gamer: {
    title: 'Interactive Breakdowns',
    subtitle: 'Behind the scenes of real-time graphics and gameplay mechanics.',
    showIndustry: false,
    showClient: false,
    maxItems: 4,
  },
  curious: {
    title: 'Case Studies',
    subtitle: 'Structured write-ups of problems solved and lessons learned.',
    showIndustry: true,
    showClient: false,
    maxItems: 4,
  },
};

const TYPE_ICONS: Record<CaseStudy['type'], React.ReactNode> = {
  'product-design': <Palette className="h-3.5 w-3.5" aria-hidden="true" />,
  'system-design': <Code className="h-3.5 w-3.5" aria-hidden="true" />,
  'ux-research': <Search className="h-3.5 w-3.5" aria-hidden="true" />,
  branding: <Layers className="h-3.5 w-3.5" aria-hidden="true" />,
  'full-project': <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />,
};

const TYPE_LABELS: Record<CaseStudy['type'], string> = {
  'product-design': 'Product Design',
  'system-design': 'System Design',
  'ux-research': 'UX Research',
  branding: 'Branding',
  'full-project': 'Full Project',
};

export function CaseStudies({ caseStudies = [], className }: CaseStudiesProps) {
  const { persona, isAdapting } = usePersona();
  const [activePdfStudy, setActivePdfStudy] = useState<CaseStudy | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!activePdfStudy?.pdfUrl) return;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActivePdfStudy(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      lastFocusedRef.current?.focus();
    };
  }, [activePdfStudy]);

  const config = PERSONA_CS_CONFIG[persona];
  const tokens = PERSONA_CONFIGS[persona].tokens;
  const displayedStudies = caseStudies.slice(0, config.maxItems);

  return (
    <section
      id="case-studies"
      data-section="case-studies"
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
              Research & Outcomes
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {config.title}
            </h2>
            <p className="mt-2 max-w-2xl text-base text-zinc-400">{config.subtitle}</p>
          </div>

          <Link
            href="/case-studies"
            onClick={() => playFoley('click')}
            className="inline-flex items-center gap-2 font-mono text-xs text-zinc-300 transition-colors hover:text-white shrink-0"
          >
            <span>All case studies ({caseStudies.length})</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {displayedStudies.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-10 text-center">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              No case studies published yet
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {displayedStudies.map((study) => (
              <article
                key={study.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0d11] transition-colors hover:border-[var(--border-accent)]"
              >
                {study.coverImage && (
                  <Link
                    href={`/case-studies/${study.slug}`}
                    className="relative aspect-video overflow-hidden border-b border-white/[0.08]"
                  >
                    <Image
                      src={study.coverImage}
                      alt={study.title}
                      fill
                      unoptimized
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </Link>
                )}

                <div className="flex flex-1 flex-col p-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span style={{ color: tokens.accentPrimary }}>
                        {TYPE_ICONS[study.type]}
                      </span>
                      {TYPE_LABELS[study.type]}
                    </span>
                    {config.showIndustry && (
                      <span className="capitalize text-zinc-500">{study.industry}</span>
                    )}
                  </div>

                  <h3 className="font-display text-xl font-semibold text-white transition-colors group-hover:text-[var(--accent-secondary)]">
                    <Link
                      href={`/case-studies/${study.slug}`}
                      onClick={() => playFoley('click')}
                    >
                      {study.title}
                    </Link>
                  </h3>

                  {config.showClient && study.client && (
                    <div className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs text-zinc-500">
                      <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{study.client}</span>
                    </div>
                  )}

                  <MarkdownRenderer
                    content={study.description}
                    inline
                    className="mt-3 line-clamp-2 text-sm leading-relaxed text-zinc-400"
                  />

                  {study.tags.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {study.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="rounded border border-white/[0.08] bg-[#12141b] px-2 py-0.5 font-mono text-[11px] text-zinc-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-4 mt-5">
                    <Link
                      href={`/case-studies/${study.slug}`}
                      onClick={() => playFoley('click')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
                    >
                      <span>Read case study</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    <div className="flex items-center gap-3">
                      {study.date && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 tabular-nums">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {new Date(study.date).getFullYear()}
                        </span>
                      )}
                      {study.pdfUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            playFoley('click');
                            setActivePdfStudy(study);
                          }}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-300 transition-colors hover:text-white cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>PDF</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {activePdfStudy?.pdfUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activePdfStudy.title} PDF`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overscroll-contain"
          onClick={() => setActivePdfStudy(null)}
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            className="w-full max-w-5xl max-h-[90vh] overflow-y-auto overscroll-contain focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <PdfViewer
              url={activePdfStudy.pdfUrl}
              title={activePdfStudy.title}
              onClose={() => setActivePdfStudy(null)}
            />
          </div>
        </div>
      )}
    </section>
  );
}

export default CaseStudies;
