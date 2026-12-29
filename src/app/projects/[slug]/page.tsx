import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, Calendar, Users } from 'lucide-react';
import { assertDatabaseReachable } from '@/lib/db';
import { getAllProjectSlugs, getProjectBySlug, getProjects } from '@/lib/notion/projects';
import { NotionRenderer } from '@/components/notion';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { RepoCard } from '@/components/projects/RepoCard';
import { AnimateIn } from '@/components/animations/AnimateIn';

export const revalidate = 300;
export const dynamic = 'force-dynamic';

export async function generateStaticParams() {
  try {
    const slugs = await getAllProjectSlugs();
    return slugs.map((slug) => ({ slug }));
  } catch (error) {
    console.error('Error generating project static params:', error);
    return [];
  }
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await assertDatabaseReachable();
  const project = await getProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  const allProjects = await getProjects();
  const relatedProjects = allProjects
    .filter((p) => p.category === project.category && p.id !== project.id)
    .slice(0, 3);

  let repoMeta = null;
  if (project.githubUrl) {
    try {
      const meta = await import('@/lib/github').then((m) =>
        m.fetchRepoMetaFromUrl(project.githubUrl as string)
      );
      repoMeta = meta;
    } catch {
      repoMeta = null;
    }
  }

  return (
    <AnimateIn distance={8} duration={0.22}>
      <div className="min-h-screen bg-[#07070a] text-zinc-100 pb-24">
        <div className="border-b border-white/[0.08]">
          <div className="mx-auto max-w-5xl px-6 pt-10">
            <Link
              href="/projects"
              className="group inline-flex items-center gap-2 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              Back to Projects
            </Link>
          </div>

          <header className="mx-auto max-w-5xl px-6 py-10 md:py-14">
            <div className="mb-5 flex flex-wrap items-center gap-3 font-mono text-xs text-zinc-400">
              <span className="rounded-full border border-white/[0.1] bg-[#0c0d11] px-3 py-1 uppercase tracking-wider text-zinc-200">
                {project.category}
              </span>

              {project.featured && (
                <span className="rounded-full border border-[var(--border-accent)] bg-[var(--surface-tint)] px-3 py-1 text-[var(--accent-secondary)]">
                  Featured
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 text-zinc-500">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {new Date(project.createdAt).toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </span>

              {project.team && project.team.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-zinc-500">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {project.team.join(', ')}
                </span>
              )}
            </div>

            <h1 className="font-display text-4xl font-semibold tracking-tight text-white md:text-5xl">
              {project.title}
            </h1>

            <MarkdownRenderer
              content={project.description}
              className="mt-4 max-w-3xl text-lg leading-relaxed text-zinc-400"
            />

            {project.techStack.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {project.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded border border-white/[0.08] bg-[#0c0d11] px-3 py-1 font-mono text-xs text-zinc-300"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            )}
          </header>
        </div>

        {project.coverImage && (
          <div className="mx-auto mt-10 max-w-5xl px-6">
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0d11]">
              <Image
                src={project.coverImage}
                alt={project.title}
                fill
                unoptimized
                className="object-cover"
              />
            </div>
          </div>
        )}

        <article className="mx-auto max-w-4xl px-6 py-12">
          {project.content && project.content.length > 0 ? (
            <NotionRenderer blocks={project.content} />
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-10 text-center">
              <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
                No extended documentation attached to this project
              </p>
            </div>
          )}

          {project.githubUrl && (
            <div className="mt-8">
              <RepoCard githubUrl={project.githubUrl} repo={repoMeta ?? undefined} />
            </div>
          )}
        </article>

        {relatedProjects.length > 0 && (
          <section className="border-t border-white/[0.08] bg-[#0c0d11]/40">
            <div className="mx-auto max-w-5xl px-6 py-14">
              <h2 className="mb-6 font-mono text-xs uppercase tracking-wider text-zinc-400">
                Related {project.category} projects
              </h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {relatedProjects.map((related) => (
                  <Link
                    key={related.id}
                    href={`/projects/${related.slug}`}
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
              href="/projects"
              className="group inline-flex items-center gap-2 font-mono text-xs text-zinc-400 transition-colors hover:text-white"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              All projects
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
