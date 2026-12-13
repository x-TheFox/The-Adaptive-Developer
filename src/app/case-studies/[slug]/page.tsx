import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  Code,
  Download,
  FileText,
  Layers,
  Palette,
  Search,
} from 'lucide-react';
import {
  getAllCaseStudySlugs,
  getCaseStudies,
  getCaseStudyBySlug,
  type CaseStudy,
} from '@/lib/notion/case-studies';
import { NotionRenderer } from '@/components/notion';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { AnimateIn } from '@/components/animations/AnimateIn';
import { CaseStudyPdfViewer } from './CaseStudyPdfViewer';

export const revalidate = 300;
export const dynamic = 'force-dynamic';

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

export async function generateStaticParams() {
  try {
    const slugs = await getAllCaseStudySlugs();
    return slugs.map((slug) => ({ slug }));
  } catch (error) {
    console.error('Error generating case study static params:', error);
    return [];
  }
}

export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const caseStudy = await getCaseStudyBySlug(slug);

  if (!caseStudy) {
    notFound();
  }

  const allCaseStudies = await getCaseStudies();
  const relatedStudies = allCaseStudies
    .filter((cs) => cs.type === caseStudy.type && cs.id !== caseStudy.id)
    .slice(0, 3);

  return (
    <AnimateIn distance={8} duration={0.22}>
      <div className="min-h-screen bg-[#07070a] text-zinc-100 pb-24">
        <div className="border-b border-white/[0.08]">
          <div className="mx-auto max-w-5xl px-6 pt-10">
            <Link
              href="/case-studies"
              className="group inline-flex items-center gap-2 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              Back to Case Studies
            </Link>
          </div>

          <header className="mx-auto max-w-5xl px-6 py-10 md:py-14">
            <div className="mb-5 flex flex-wrap items-center gap-3 font-mono text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#0c0d11] px-3 py-1 text-zinc-200">
                <span style={{ color: 'var(--accent-primary)' }}>
                  {TYPE_ICONS[caseStudy.type]}
                </span>
                {TYPE_LABELS[caseStudy.type]}
              </span>

              <span className="rounded-full border border-white/[0.08] bg-[#0c0d11] px-3 py-1 capitalize text-zinc-400">
                {caseStudy.industry}
              </span>

              {caseStudy.featured && (
                <span className="rounded-full border border-[var(--border-accent)] bg-[var(--surface-tint)] px-3 py-1 text-[var(--accent-secondary)]">
                  Featured
                </span>
              )}

              {caseStudy.date && (
                <span className="inline-flex items-center gap-1.5 text-zinc-500">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  {new Date(caseStudy.date).toLocaleDateString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
              )}
            </div>

            <h1 className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
              {caseStudy.title}
            </h1>

            {caseStudy.client && (
              <div className="mt-4 inline-flex items-center gap-2 font-mono text-xs text-zinc-400">
                <Building2 className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                <span>Client: {caseStudy.client}</span>
              </div>
            )}

            <MarkdownRenderer
              content={caseStudy.description}
              className="mt-4 max-w-3xl text-lg leading-relaxed text-zinc-400"
            />

            {caseStudy.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {caseStudy.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-white/[0.08] bg-[#0c0d11] px-3 py-1 font-mono text-xs text-zinc-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </header>
        </div>

        {caseStudy.coverImage && (
          <div className="mx-auto mt-10 max-w-5xl px-6">
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0d11]">
              <Image
                src={caseStudy.coverImage}
                alt={caseStudy.title}
                fill
                unoptimized
                className="object-cover"
              />
            </div>
          </div>
        )}

        {caseStudy.pdfUrl && (
          <div className="mx-auto mt-12 max-w-5xl px-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-white">
                <FileText className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                Case Study Document
              </h2>
              <a
                href={caseStudy.pdfUrl}
                download
                className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#0c0d11] px-3.5 py-2 font-mono text-xs text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </a>
            </div>
            <CaseStudyPdfViewer url={caseStudy.pdfUrl} title={caseStudy.title} />
          </div>
        )}

        <article className="mx-auto max-w-4xl px-6 py-12">
          {caseStudy.content && caseStudy.content.length > 0 ? (
            <NotionRenderer blocks={caseStudy.content} />
          ) : !caseStudy.pdfUrl ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-10 text-center">
              <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
                No extended content attached to this case study
              </p>
            </div>
          ) : null}
        </article>

        {relatedStudies.length > 0 && (
          <section className="border-t border-white/[0.08] bg-[#0c0d11]/40">
            <div className="mx-auto max-w-5xl px-6 py-14">
              <h2 className="mb-6 font-mono text-xs uppercase tracking-wider text-zinc-400">
                Related {TYPE_LABELS[caseStudy.type]} Studies
              </h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {relatedStudies.map((related) => (
                  <Link
                    key={related.id}
                    href={`/case-studies/${related.slug}`}
                    className="group block rounded-xl border border-white/[0.08] bg-[#0c0d11] p-4 transition-colors hover:border-[var(--border-accent)]"
                  >
                    {related.coverImage && (
                      <div className="relative mb-3 aspect-video overflow-hidden rounded-lg border border-white/[0.06]">
                        <Image
                          src={related.coverImage}
                          alt={related.title}
                          fill
                          unoptimized
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                    )}
                    <h3 className="font-display font-semibold text-white transition-colors group-hover:text-[var(--accent-secondary)]">
                      {related.title}
                    </h3>
                    <MarkdownRenderer
                      content={related.description}
                      inline
                      disableLinks
                      className="mt-1 line-clamp-2 text-xs text-zinc-500"
                    />
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        <footer className="border-t border-white/[0.08]">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-8">
            <Link
              href="/case-studies"
              className="group inline-flex items-center gap-2 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              All case studies
            </Link>
            <Link
              href="/intake"
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-[#07070a] transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Work with me
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </footer>
      </div>
    </AnimateIn>
  );
}
