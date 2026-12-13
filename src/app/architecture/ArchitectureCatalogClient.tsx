'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  Code2,
  Database,
  Network,
  Server,
  Workflow,
} from 'lucide-react';
import type { ArchitectureDoc } from '@/lib/notion/architecture';
import { PERSONA_CONFIGS } from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { ArchitectureFlythrough } from '@/components/webgl/ArchitectureFlythrough';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { DiagramLink } from './DiagramLink';
import { cn } from '@/lib/utils';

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

interface ArchitectureCatalogClientProps {
  docs: ArchitectureDoc[];
  featuredDocs: ArchitectureDoc[];
  hasFilter: boolean;
}

export function ArchitectureCatalogClient({
  docs,
  featuredDocs,
  hasFilter,
}: ArchitectureCatalogClientProps) {
  const { persona } = usePersona();
  const [activeSlug, setActiveSlug] = useState<string | undefined>(docs[0]?.slug);
  const tokens = PERSONA_CONFIGS[persona].tokens;

  const listDocs = hasFilter ? docs : docs.filter((d) => !d.featured);

  return (
    <div className="space-y-12">
      <ArchitectureFlythrough
        docs={docs}
        activeSlug={activeSlug}
        persona={persona}
        accentColor={tokens.accentPrimary}
        onSelectDoc={setActiveSlug}
        className="border-white/[0.08] bg-[#0c0d11]"
      />

      {featuredDocs.length > 0 && !hasFilter && (
        <section>
          <div className="mb-6 flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
              Featured Blueprints
            </h2>
            <span className="font-mono text-xs text-zinc-500 tabular-nums">
              {featuredDocs.length}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {featuredDocs.map((doc) => (
              <ArchitectureDocCard
                key={doc.id}
                doc={doc}
                featured
                isActive={doc.slug === activeSlug}
                onFocusNode={() => setActiveSlug(doc.slug)}
              />
            ))}
          </div>
        </section>
      )}

      {listDocs.length > 0 && (
        <section>
          {featuredDocs.length > 0 && !hasFilter && (
            <div className="mb-6 flex items-center justify-between border-b border-white/[0.06] pb-3">
              <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                All Documents
              </h2>
            </div>
          )}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {listDocs.map((doc) => (
              <ArchitectureDocCard
                key={doc.id}
                doc={doc}
                isActive={doc.slug === activeSlug}
                onFocusNode={() => setActiveSlug(doc.slug)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function ArchitectureDocCard({
  doc,
  featured = false,
  isActive,
  onFocusNode,
}: {
  doc: ArchitectureDoc;
  featured?: boolean;
  isActive: boolean;
  onFocusNode: () => void;
}) {
  return (
    <article
      onMouseEnter={onFocusNode}
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border bg-[#0c0d11] transition-colors',
        isActive
          ? 'border-[var(--border-accent)]'
          : 'border-white/[0.08] hover:border-white/[0.18]'
      )}
    >
      <Link
        href={`/architecture/${doc.slug}`}
        className="flex flex-1 flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-primary)]"
      >
        {doc.coverImage && (
          <div className="relative aspect-video overflow-hidden border-b border-white/[0.08]">
            <Image
              src={doc.coverImage}
              alt={doc.title}
              fill
              unoptimized
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </div>
        )}

        <div className="flex flex-1 flex-col p-6 pb-4">
          <div className="mb-3 flex items-center justify-between gap-2 font-mono text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span style={{ color: 'var(--accent-primary)' }}>
                {TYPE_ICONS[doc.type]}
              </span>
              {TYPE_LABELS[doc.type]}
            </span>
            {doc.featured && (
              <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                Featured
              </span>
            )}
          </div>

          <h3
            className={cn(
              'font-display font-semibold text-white transition-colors group-hover:text-[var(--accent-secondary)]',
              featured ? 'text-xl' : 'text-lg'
            )}
          >
            {doc.title}
          </h3>

          <MarkdownRenderer
            content={doc.description}
            inline
            disableLinks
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
        </div>
      </Link>

      <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] px-6 py-4">
        {doc.diagramUrl ? <DiagramLink url={doc.diagramUrl} /> : <span />}
        <Link
          href={`/architecture/${doc.slug}`}
          aria-label={`Explore ${doc.title}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded"
        >
          <span>Explore</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
