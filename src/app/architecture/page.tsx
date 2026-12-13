import Link from 'next/link';
import {
  ArrowLeft,
  Code2,
  Database,
  Filter,
  Layers,
  Network,
  Server,
  Workflow,
} from 'lucide-react';
import { getArchitectureDocs, type ArchitectureDoc } from '@/lib/notion/architecture';
import { AnimateIn } from '@/components/animations/AnimateIn';
import { cn } from '@/lib/utils';
import { ArchitectureCatalogClient } from './ArchitectureCatalogClient';

export const revalidate = 300;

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

export default async function ArchitecturePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const params = await searchParams;
  const allDocs = await getArchitectureDocs();

  const sortedDocs = [...allDocs].sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const docs = params.type
    ? sortedDocs.filter((d) => d.type === params.type)
    : sortedDocs;

  const types = [...new Set(allDocs.map((d) => d.type))];
  const featuredDocs = docs.filter((d) => d.featured);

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
              <Layers
                className="h-3.5 w-3.5"
                style={{ color: 'var(--accent-primary)' }}
                aria-hidden="true"
              />
              <span>System Architecture</span>
            </div>

            <h1 className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
              Topologies, Specs & Trade-Offs
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-400">
              Interactive architecture flythrough, infrastructure blueprints, API contracts, and data models.
            </p>

            <dl className="mt-8 grid max-w-md grid-cols-3 gap-6 border-t border-white/[0.08] pt-6">
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Specs
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                  {allDocs.length}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Featured
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                  {allDocs.filter((d) => d.featured).length}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Domains
                </dt>
                <dd className="mt-1 font-display text-2xl font-semibold text-white tabular-nums">
                  {types.length}
                </dd>
              </div>
            </dl>
          </div>
        </header>

        <div className="sticky top-14 z-20 border-b border-white/[0.08] bg-[#07070a]/88 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-6 py-3.5">
            <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              <Filter className="h-3 w-3" aria-hidden="true" />
              Domain
            </span>
            <Link
              href="/architecture"
              className={cn(
                'rounded-full border px-3 py-1 font-mono text-xs transition-colors',
                !params.type
                  ? 'border-[var(--border-accent)] bg-white/[0.1] text-white'
                  : 'border-white/[0.08] bg-[#0c0d11] text-zinc-400 hover:border-white/[0.18] hover:text-white'
              )}
            >
              All
            </Link>
            {types.map((type) => (
              <Link
                key={type}
                href={`/architecture?type=${type}`}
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
        </div>

        <div className="mx-auto max-w-6xl px-6 py-12">
          {docs.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] py-20 px-6 text-center">
              <Layers className="mx-auto mb-4 h-8 w-8 text-zinc-600" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-zinc-200">
                No architecture documents found
              </h2>
              <p className="mt-2 text-sm text-zinc-500">
                Try clearing filters or check back later.
              </p>
              <Link
                href="/architecture"
                className="mt-6 inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#12141b] px-4 py-2 font-mono text-xs text-white transition-colors hover:border-white/[0.2]"
              >
                Clear filters
              </Link>
            </div>
          ) : (
            <ArchitectureCatalogClient
              docs={docs}
              featuredDocs={featuredDocs}
              hasFilter={Boolean(params.type)}
            />
          )}
        </div>
      </div>
    </AnimateIn>
  );
}
