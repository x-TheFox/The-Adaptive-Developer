'use client';

import {
  Github,
  Globe,
  Linkedin,
  Mail,
  MapPin,
  Twitter,
  FileDown,
} from 'lucide-react';
import { PERSONA_CONFIGS } from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { cn } from '@/lib/utils';
import type { HighlightData, ProfileData } from './types';

interface AboutProps {
  title?: string;
  content?: string;
  highlights?: HighlightData[];
  profile?: ProfileData;
  className?: string;
}

const socialIconMap: Record<string, React.ReactNode> = {
  github: <Github className="h-4 w-4" aria-hidden="true" />,
  linkedin: <Linkedin className="h-4 w-4" aria-hidden="true" />,
  twitter: <Twitter className="h-4 w-4" aria-hidden="true" />,
  website: <Globe className="h-4 w-4" aria-hidden="true" />,
  email: <Mail className="h-4 w-4" aria-hidden="true" />,
};

export function About({
  title = 'About',
  content = '',
  highlights = [],
  profile,
  className,
}: AboutProps) {
  const { persona } = usePersona();
  const tokens = PERSONA_CONFIGS[persona].tokens;
  const paragraphs = content
    .split('\n\n')
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <section
      id="about"
      data-section="about"
      className={cn('relative border-b border-white/[0.08] py-24 px-6', className)}
    >
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Editorial Narrative */}
          <div className="lg:col-span-7">
            <div className="mb-2 font-mono text-xs uppercase tracking-wider text-zinc-500">
              Profile Brief
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {title}
            </h2>

            {paragraphs.length > 0 ? (
              <div className="mt-6 space-y-5 text-base leading-relaxed text-zinc-300">
                {paragraphs.map((paragraph, index) => (
                  <p key={index} className="max-w-2xl">
                    {paragraph}
                  </p>
                ))}
              </div>
            ) : profile?.bio ? (
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-zinc-300">
                {profile.bio}
              </p>
            ) : (
              <p className="mt-6 text-sm text-zinc-500">
                Profile narrative has not been configured yet.
              </p>
            )}

            {highlights.length > 0 && (
              <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {highlights.map((highlight) => (
                  <div
                    key={highlight.label}
                    className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-4"
                  >
                    <div
                      className="font-display text-lg font-semibold text-white"
                      style={{ color: tokens.accentSecondary }}
                    >
                      {highlight.value}
                    </div>
                    <div className="mt-1 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                      {highlight.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Technical Metadata Column */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-6">
              <div className="mb-4 font-mono text-xs uppercase tracking-wider text-zinc-500">
                Coordinates & Links
              </div>

              <dl className="space-y-4 text-sm">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                  <dt className="font-mono text-xs text-zinc-500">Name</dt>
                  <dd className="font-medium text-white">{profile?.name || 'Sam Adrian'}</dd>
                </div>

                {profile?.location && (
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <dt className="font-mono text-xs text-zinc-500">Location</dt>
                    <dd className="inline-flex items-center gap-1.5 text-zinc-200">
                      <MapPin className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                      {profile.location}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                  <dt className="font-mono text-xs text-zinc-500">Status</dt>
                  <dd className="inline-flex items-center gap-2 text-zinc-200">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-2 w-2 rounded-full',
                        profile?.available ? 'bg-emerald-400' : 'bg-zinc-500'
                      )}
                    />
                    {profile?.available ? 'Open to opportunities' : 'Focused on active builds'}
                  </dd>
                </div>

                {profile?.email && (
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <dt className="font-mono text-xs text-zinc-500">Direct Email</dt>
                    <dd className="min-w-0 truncate pl-4">
                      <a
                        href={`mailto:${profile.email}`}
                        className="font-mono text-xs text-zinc-200 underline decoration-white/20 underline-offset-4 hover:text-white"
                      >
                        {profile.email}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>

              {/* Social & Resume Actions */}
              <div className="mt-6 flex flex-wrap items-center gap-2">
                {profile?.socialLinks &&
                  Object.entries(profile.socialLinks).map(([platform, url]) => (
                    <a
                      key={platform}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={platform}
                      title={platform.charAt(0).toUpperCase() + platform.slice(1)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#12141b] text-zinc-300 transition-colors hover:border-white/[0.2] hover:text-white"
                    >
                      {socialIconMap[platform.toLowerCase()] || (
                        <Globe className="h-4 w-4" aria-hidden="true" />
                      )}
                    </a>
                  ))}

                {profile?.resumeUrl && (
                  <a
                    href={profile.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto inline-flex h-9 items-center gap-2 rounded-lg border border-white/[0.1] bg-[#12141b] px-3.5 font-mono text-xs text-zinc-200 transition-colors hover:border-white/[0.22] hover:text-white"
                  >
                    <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Resume PDF</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
