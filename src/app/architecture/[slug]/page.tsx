import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  ArrowRight,
  Code2,
  Database,
  ExternalLink,
  Layers,
  Network,
  Server,
  Workflow,
} from 'lucide-react';
import {
  getAllArchitectureDocSlugs,
  getArchitectureDocBySlug,
  getArchitectureDocs,
  type ArchitectureDoc,
} from '@/lib/notion/architecture';
import { NotionRenderer } from '@/components/notion';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { AnimateIn } from '@/components/animations/AnimateIn';
import { ArchitectureDiagramViewer } from './ArchitectureDiagramViewer';

export const revalidate = 300;
export const dynamic = 'force-dynamic';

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

export async function generateStaticParams() {
  try {
    const slugs = await getAllArchitectureDocSlugs();
    return slugs.map((slug) => ({ slug }));
  } catch (error) {
    console.error('Error generating architecture static params:', error);
    return [];
  }
}

export default async function ArchitectureDocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = await getArchitectureDocBySlug(slug);

  if (!doc) {
    notFound();
  }

  const allDocs = await getArchitectureDocs();
  const relatedDocs = allDocs
    .filter((d) => d.type === doc.type && d.id !== doc.id)
    .slice(0, 3);

  return (
    <AnimateIn distance={8} duration={0.22}>
      <div className="min-h-screen bg-[#07070a] text-zinc-100 pb-24">
        <div className="border-b border-white/[0.08]">
          <div className="mx-auto max-w-5xl px-6 pt-10">
            <Link
              href="/architecture"
              className="group inline-flex items-center gap-2 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              Back to Architecture
            </Link>
          </div>

          <header className="mx-auto max-w-5xl px-6 py-10 md:py-14">
            <div className="mb-5 flex flex-wrap items-center gap-3 font-mono text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#0c0d11] px-3 py-1 text-zinc-200">
                <span style={{ color: 'var(--accent-primary)' }}>
                  {TYPE_ICONS[doc.type]}
                </span>
                {TYPE_LABELS[doc.type]}
              </span>

              {doc.featured && (
                <span className="rounded-full border border-[var(--border-accent)] bg-[var(--surface-tint)] px-3 py-1 text-[var(--accent-secondary)]">
                  Featured
                </span>
              )}
            </div>

            <h1 className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
              {doc.title}
            </h1>

            <MarkdownRenderer
              content={doc.description}
              className="mt-4 max-w-3xl text-lg leading-relaxed text-zinc-400"
            />

            {doc.techStack.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {doc.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded border border-white/[0.08] bg-[#0c0d11] px-3 py-1 font-mono text-xs text-zinc-300"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            )}

            {doc.diagramUrl && (
              <div className="mt-6">
                <a
                  href={doc.diagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-[#07070a] transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open Full Diagram</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </header>
        </div>

        {doc.coverImage && (
          <div className="mx-auto mt-10 max-w-5xl px-6">
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0d11]">
              <Image
                src={doc.coverImage}
                alt={doc.title}
                fill
                unoptimized
                className="object-cover"
              />
            </div>
          </div>
        )}

        {doc.diagramUrl && (
          <div className="mx-auto mt-12 max-w-5xl px-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-white">
                <Layers className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                Architecture Diagram
              </h2>
              <a
                href={doc.diagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#0c0d11] px-3.5 py-2 font-mono text-xs text-zinc-200 transition-colors hover:border-white/[0.2] hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Open Source
              </a>
            </div>
            <ArchitectureDiagramViewer diagramUrl={doc.diagramUrl} title={doc.title} />
          </div>
        )}

        <article className="mx-auto max-w-4xl px-6 py-12">
          {doc.content && doc.content.length > 0 ? (
            <NotionRenderer blocks={doc.content} />
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-10 text-center">
              <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
                No extended documentation attached
              </p>
            </div>
          )}
        </article>

        {relatedDocs.length > 0 && (
          <section className="border-t border-white/[0.08] bg-[#0c0d11]/40">
            <div className="mx-auto max-w-5xl px-6 py-14">
              <h2 className="mb-6 font-mono text-xs uppercase tracking-wider text-zinc-400">
                Related {TYPE_LABELS[doc.type]}
              </h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {relatedDocs.map((related) => (
                  <Link
                    key={related.id}
                    href={`/architecture/${related.slug}`}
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
              href="/architecture"
              className="group inline-flex items-center gap-2 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              All architecture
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
