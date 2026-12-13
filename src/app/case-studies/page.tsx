import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  Code,
  FileText,
  Filter,
  Layers,
  Palette,
  Search,
} from 'lucide-react';
import { getCaseStudies, type CaseStudy } from '@/lib/notion/case-studies';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { AnimateIn } from '@/components/animations/AnimateIn';
import { cn } from '@/lib/utils';

export const revalidate = 300;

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

export default async function CaseStudiesPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; industry?: string }>;
}) {
  const params = await searchParams;
  const allCaseStudies = await getCaseStudies();

  const sortedStudies = [...allCaseStudies].sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  let caseStudies = sortedStudies;
  if (params.type) {
    caseStudies = caseStudies.filter((cs) => cs.type === params.type);
  }
  if (params.industry) {
    caseStudies = caseStudies.filter((cs) => cs.industry === params.industry);
  }

  const types = [...new Set(allCaseStudies.map((cs) => cs.type))];
  const industries = [...new Set(allCaseStudies.map((cs) => cs.industry))];
  const featuredStudies = caseStudies.filter((cs) => cs.featured);
  const hasFilters = Boolean(params.type || params.industry);

  return (
    <AnimateIn distance={8} duration={0.22}>
      <div className="min-h-screen bg-[#07070a] text-zinc-100 pb-24">
        <header className="border-b border-white/[0.08]">
          <div className="mx-auto max-w-6xl px-6 py-16 md:py-20">
            <Link
              href="/"
              className="group mb-6 inline-flex items-center gap-2 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              Back to Overview
            </Link>

            <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-zinc-400">
              <FileText
                className="h-3.5 w-3.5"
                style={{ color: 'var(--accent-primary)' }}
                aria-hidden="true"
              />
              <span>Case Studies</span>
            </div>

            <h1 className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
              Process, Craft & Outcomes
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-400">
              Detailed studies exploring system constraints, product design decisions, and measurable results.
            </p>

            <dl className="mt-8 grid max-w-md grid-cols-3 gap-6 border-t border-white/[0.08] pt-6">
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Studies
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                  {allCaseStudies.length}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Featured
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                  {allCaseStudies.filter((cs) => cs.featured).length}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Industries
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                  {industries.length}
                </dd>
              </div>
            </dl>
          </div>
        </header>

        {/* Sticky Filter Bar */}
        <div className="sticky top-14 z-20 border-b border-white/[0.08] bg-[#07070a]/88 backdrop-blur-md">
          <div className="mx-auto max-w-6xl space-y-3 px-6 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                <Filter className="h-3 w-3" aria-hidden="true" />
                Discipline
              </span>
              <Link
                href="/case-studies"
                className={cn(
                  'rounded-full border px-3 py-1 font-mono text-xs transition-colors',
                  !hasFilters
                    ? 'border-[var(--border-accent)] bg-white/[0.1] text-white'
                    : 'border-white/[0.08] bg-[#0c0d11] text-zinc-400 hover:border-white/[0.18] hover:text-white'
                )}
              >
                All
              </Link>
              {types.map((type) => (
                <Link
                  key={type}
                  href={`/case-studies?type=${type}`}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs transition-colors',
                    params.type === type
                      ? 'border-[var(--border-accent)] bg-white/[0.1] text-white'
                      : 'border-white/[0.08] bg-[#0c0d11] text-zinc-400 hover:border-white/[0.18] hover:text-white'
                  )}
                >
                  {TYPE_ICONS[type]}
                  {TYPE_LABELS[type]}
                </Link>
              ))}
            </div>

            {industries.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2.5">
                <span className="mr-1 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Industry
                </span>
                {industries.map((industry) => (
                  <Link
                    key={industry}
                    href={`/case-studies?industry=${industry}`}
                    className={cn(
                      'rounded-full border px-3 py-1 font-mono text-xs capitalize transition-colors',
                      params.industry === industry
                        ? 'border-[var(--border-accent)] bg-white/[0.1] text-white'
                        : 'border-white/[0.08] bg-[#0c0d11] text-zinc-400 hover:border-white/[0.18] hover:text-white'
                    )}
                  >
                    {industry}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-6 py-12">
          {caseStudies.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] py-20 px-6 text-center">
              <FileText className="mx-auto mb-4 h-8 w-8 text-zinc-600" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-zinc-200">
                No case studies found
              </h2>
              <p className="mt-2 text-sm text-zinc-500">
                Try clearing filters or check back once studies are published.
              </p>
              <Link
                href="/case-studies"
                className="mt-6 inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#12141b] px-4 py-2 font-mono text-xs text-white transition-colors hover:border-white/[0.2]"
              >
                Clear filters
              </Link>
            </div>
          ) : (
            <div className="space-y-14">
              {featuredStudies.length > 0 && !hasFilters && (
                <section>
                  <div className="mb-6 flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                      Featured Case Studies
                    </h2>
                    <span className="font-mono text-xs text-zinc-500 tabular-nums">
                      {featuredStudies.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {featuredStudies.map((study) => (
                      <CaseStudyCard key={study.id} study={study} featured />
                    ))}
                  </div>
                </section>
              )}

              <section>
                {featuredStudies.length > 0 && !hasFilters && (
                  <div className="mb-6 flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                      All Studies
                    </h2>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {(hasFilters
                    ? caseStudies
                    : caseStudies.filter((cs) => !cs.featured)
                  ).map((study) => (
                    <CaseStudyCard key={study.id} study={study} />
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </AnimateIn>
  );
}

function CaseStudyCard({
  study,
  featured = false,
}: {
  study: CaseStudy;
  featured?: boolean;
}) {
  return (
    <Link
      href={`/case-studies/${study.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0d11] transition-colors hover:border-[var(--border-accent)]"
    >
      {study.coverImage && (
        <div className="relative aspect-video overflow-hidden border-b border-white/[0.08]">
          <Image
            src={study.coverImage}
            alt={study.title}
            fill
            unoptimized
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </div>
      )}

      <div className="flex flex-1 flex-col p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span style={{ color: 'var(--accent-primary)' }}>
              {TYPE_ICONS[study.type]}
            </span>
            {TYPE_LABELS[study.type]}
          </span>
          <span className="capitalize text-zinc-500">{study.industry}</span>
        </div>

        <h3
          className={cn(
            'font-display font-semibold text-white transition-colors group-hover:text-[var(--accent-secondary)]',
            featured ? 'text-xl' : 'text-lg'
          )}
        >
          {study.title}
        </h3>

        {study.client && (
          <div className="mt-2 flex items-center gap-1.5 font-mono text-xs text-zinc-500">
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{study.client}</span>
          </div>
        )}

        <MarkdownRenderer
          content={study.description}
          inline
          disableLinks
          className="mt-3 line-clamp-2 text-sm leading-relaxed text-zinc-400"
        />

        {study.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {study.tags.slice(0, 3).map((tag) => (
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
          {study.date ? (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 tabular-nums">
              <Calendar className="h-3 w-3" aria-hidden="true" />
              {new Date(study.date).toLocaleDateString('en-US', {
                month: 'short',
                year: 'numeric',
              })}
            </span>
          ) : (
            <span />
          )}

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors group-hover:text-white">
            Read study
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
