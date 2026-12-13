import Link from 'next/link';
import { ArrowLeft, Filter, Folder, Search } from 'lucide-react';
import { getProjects } from '@/lib/notion/projects';
import { AnimateIn } from '@/components/animations/AnimateIn';
import { cn } from '@/lib/utils';
import { ProjectsCatalogGrid } from './ProjectsCatalogGrid';

export const revalidate = 300;

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>;
}) {
  const params = await searchParams;
  const allProjects = await getProjects();

  const sortedProjects = [...allProjects].sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const projects = params.category
    ? sortedProjects.filter((p) => p.category === params.category)
    : sortedProjects;

  const categories = [...new Set(allProjects.map((p) => p.category))];
  const featuredProjects = projects.filter((p) => p.featured);
  const regularProjects = projects.filter((p) => !p.featured);

  return (
    <AnimateIn distance={8} duration={0.22}>
      <div className="min-h-screen bg-[#07070a] text-zinc-100 pb-24">
        <header className="border-b border-white/[0.08] bg-[#07070a]">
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
              <Folder className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              <span>Projects Index</span>
            </div>

            <h1 className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
              Shipped Systems & Experiments
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-400">
              Production web platforms, AI workflows, interactive graphics, and developer tooling.
            </p>

            <dl className="mt-8 grid max-w-md grid-cols-3 gap-6 border-t border-white/[0.08] pt-6">
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">Total</dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                  {allProjects.length}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">Featured</dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                  {allProjects.filter((p) => p.featured).length}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">Categories</dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                  {categories.length}
                </dd>
              </div>
            </dl>
          </div>
        </header>

        {/* Category Filter Bar */}
        <div className="sticky top-14 z-20 border-b border-white/[0.08] bg-[#07070a]/88 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-6 py-3.5">
            <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              <Filter className="h-3 w-3" aria-hidden="true" />
              Filter
            </span>

            <Link
              href="/projects"
              className={cn(
                'rounded-full border px-3 py-1 font-mono text-xs transition-colors',
                !params.category
                  ? 'border-[var(--border-accent)] bg-white/[0.1] text-white'
                  : 'border-white/[0.08] bg-[#0c0d11] text-zinc-400 hover:border-white/[0.18] hover:text-white'
              )}
            >
              All
            </Link>

            {categories.map((cat) => (
              <Link
                key={cat}
                href={`/projects?category=${cat}`}
                className={cn(
                  'rounded-full border px-3 py-1 font-mono text-xs capitalize transition-colors',
                  params.category === cat
                    ? 'border-[var(--border-accent)] bg-white/[0.1] text-white'
                    : 'border-white/[0.08] bg-[#0c0d11] text-zinc-400 hover:border-white/[0.18] hover:text-white'
                )}
              >
                {cat}
              </Link>
            ))}
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-6 py-12">
          {projects.length > 0 ? (
            <ProjectsCatalogGrid
              featuredProjects={featuredProjects}
              regularProjects={regularProjects}
            />
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] py-20 px-6 text-center">
              <Search className="mx-auto mb-4 h-8 w-8 text-zinc-600" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-zinc-200">
                No matching projects
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500">
                {params.category
                  ? `No published projects in the "${params.category}" category yet.`
                  : 'Projects will appear here once published in Postgres or Notion.'}
              </p>
              {params.category && (
                <Link
                  href="/projects"
                  className="mt-6 inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#12141b] px-4 py-2 font-mono text-xs text-white transition-colors hover:border-white/[0.2]"
                >
                  Clear filter
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </AnimateIn>
  );
}
