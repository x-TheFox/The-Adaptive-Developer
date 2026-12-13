import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Music, Radio, RefreshCw, Rocket, Target } from 'lucide-react';
import { getNowPageData, type NowSection } from '@/lib/notion/now';
import { NotionRenderer } from '@/components/notion';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { AnimateIn } from '@/components/animations/AnimateIn';
import { formatRelativeTime } from '@/lib/utils';

export const revalidate = 300;

const SECTION_ICONS: Record<string, React.ReactNode> = {
  'working-on': <Rocket className="h-4 w-4" aria-hidden="true" />,
  learning: <BookOpen className="h-4 w-4" aria-hidden="true" />,
  goals: <Target className="h-4 w-4" aria-hidden="true" />,
  vibe: <Music className="h-4 w-4" aria-hidden="true" />,
};

export default async function NowPage() {
  const { sections, lastUpdated } = await getNowPageData();

  return (
    <AnimateIn distance={8} duration={0.22}>
      <div className="min-h-screen bg-[#07070a] text-zinc-100 pb-24">
        <header className="border-b border-white/[0.08]">
          <div className="mx-auto max-w-4xl px-6 py-16 md:py-20">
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
              <Radio
                className="h-3.5 w-3.5"
                style={{ color: 'var(--accent-primary)' }}
                aria-hidden="true"
              />
              <span>Now Log</span>
            </div>

            <h1 className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
              What I&apos;m Focusing On Now
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-400">
              Active builds, research threads, and engineering priorities — inspired by{' '}
              <a
                href="https://nownownow.com/about"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent-secondary)] underline decoration-[var(--border-accent)] underline-offset-4 hover:text-white"
              >
                nownownow.com
              </a>
              .
            </p>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#0c0d11] px-3 py-1 font-mono text-xs text-zinc-400">
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Updated {formatRelativeTime(new Date(lastUpdated))}</span>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-4xl px-6 py-12">
          {sections.length > 0 ? (
            <div className="space-y-6">
              {sections.map((section) => (
                <NowSectionCard key={section.id} section={section} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] py-16 px-6 text-center">
              <Rocket className="mx-auto mb-3 h-7 w-7 text-zinc-600" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-zinc-200">
                No active focus entries yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500">
                Publish in-progress projects or Now entries in Admin Studio or Notion to populate this log.
              </p>
            </div>
          )}
        </div>

        <footer className="border-t border-white/[0.08]">
          <div className="mx-auto max-w-4xl px-6 py-8">
            <p className="font-mono text-xs text-zinc-500">
              Synced from Postgres CMS & Notion workspace with 5-minute ISR and on-demand revalidation.
            </p>
          </div>
        </footer>
      </div>
    </AnimateIn>
  );
}

function NowSectionCard({ section }: { section: NowSection }) {
  const icon = SECTION_ICONS[section.type] || <Rocket className="h-4 w-4" aria-hidden="true" />;

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
        <div className="flex items-center gap-3">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#12141b]"
            style={{ color: 'var(--accent-primary)' }}
          >
            {icon}
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              {section.type.replace('-', ' ')}
            </div>
            <h2 className="font-display text-xl font-semibold text-white">
              {section.title || formatSectionType(section.type)}
            </h2>
          </div>
        </div>

        {section.project?.progress !== undefined && (
          <div className="flex items-center gap-2 font-mono text-xs text-zinc-400 tabular-nums">
            <span>{section.project.progress}%</span>
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${section.project.progress}%`,
                  backgroundColor: 'var(--accent-primary)',
                }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-5">
        {section.content && (
          <MarkdownRenderer
            content={section.content}
            compact
            className="text-sm leading-relaxed text-zinc-300"
          />
        )}

        {section.project?.techStack && section.project.techStack.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {section.project.techStack.map((tech) => (
              <span
                key={tech}
                className="rounded border border-white/[0.08] bg-[#12141b] px-2 py-0.5 font-mono text-[11px] text-zinc-300"
              >
                {tech}
              </span>
            ))}
          </div>
        )}

        {section.blocks && section.blocks.length > 0 && (
          <div className="mt-5">
            <Suspense
              fallback={
                <div className="h-20 animate-pulse rounded-lg bg-white/[0.04]" />
              }
            >
              <NotionRenderer blocks={section.blocks} />
            </Suspense>
          </div>
        )}
      </div>
    </section>
  );
}

function formatSectionType(type: string): string {
  return type
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
