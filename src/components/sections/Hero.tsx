'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, ArrowUpRight, Download, Grid3X3, MapPin, Zap } from 'lucide-react';
import { PERSONA_CONFIGS, type PersonaType } from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { useExperienceStore } from '@/stores/experience-store';
import { SplitTextReveal } from '@/components/motion/SplitTextReveal';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { playFoley, unlockAudio } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';
import type { HeroContentData, ProfileData } from './types';

interface HeroProps {
  heroContent?: Record<PersonaType, HeroContentData>;
  profile?: ProfileData;
  className?: string;
}

const emptySubscribe = () => () => {};

function isExternalHref(href: string): boolean {
  return href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:');
}

export function Hero({ heroContent, profile, className }: HeroProps) {
  const { persona, isAdapting, confidence, isLocked } = usePersona();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const webglSupported = useExperienceStore((s) => s.webglSupported);
  const effectiveQuality = useExperienceStore((s) => s.effectiveQuality);
  const reducedMotion = useExperienceStore((s) => s.reducedMotion);
  const voxelSnap = useExperienceStore((s) => s.telemetry.voxelSnap);
  const activeFps = useExperienceStore((s) => s.telemetry.activeFps);
  const particleCount = useExperienceStore((s) => s.telemetry.particleCount);
  const setVoxelSnap = useExperienceStore((s) => s.setVoxelSnap);
  const triggerShockwave = useExperienceStore((s) => s.triggerShockwave);

  const config = PERSONA_CONFIGS[persona];
  const dbHero = heroContent?.[persona];

  const headline = dbHero?.headline || profile?.name || 'Adaptive Systems & Engineering';
  const subheadline =
    dbHero?.subheadline ||
    profile?.shortBio ||
    profile?.bio ||
    'Building resilient full-stack platforms, applied AI workflows, and real-time 3D web architectures.';
  const rawCtaText = dbHero?.ctaText || 'Explore Projects';
  const rawCtaHref = dbHero?.ctaHref || '#projects';
  const rawSecondaryCtaText = dbHero?.secondaryCtaText || null;
  const rawSecondaryCtaHref = dbHero?.secondaryCtaHref || null;

  // Resolve dynamic profile links cleanly without falling back to a missing static /resume.pdf
  const hasResumeUrl = Boolean(profile?.resumeUrl && profile.resumeUrl.trim().length > 0);
  const ctaHrefUnresolvedResume = rawCtaHref === '/resume.pdf' && !hasResumeUrl;
  const resolvedCtaHref =
    rawCtaHref === '/resume.pdf'
      ? profile?.resumeUrl || '#experience'
      : rawCtaText.toLowerCase().includes('github') && profile?.socialLinks?.github
        ? profile.socialLinks.github
        : rawCtaHref;

  const ctaText =
    ctaHrefUnresolvedResume && rawCtaText.toLowerCase().includes('resume')
      ? 'View Experience'
      : rawCtaText;

  const secondaryResumeMissing = rawSecondaryCtaHref === '/resume.pdf' && !hasResumeUrl;
  const secondaryCtaHref =
    rawSecondaryCtaHref === '/resume.pdf'
      ? profile?.resumeUrl || '/intake'
      : rawSecondaryCtaHref;
  const secondaryCtaText =
    secondaryResumeMissing && rawSecondaryCtaText?.toLowerCase().includes('resume')
      ? "Let's Talk"
      : rawSecondaryCtaText;

  const isResumeDownload =
    resolvedCtaHref.endsWith('.pdf') && !ctaHrefUnresolvedResume;
  const showWebGLField = mounted && webglSupported && !reducedMotion && effectiveQuality === 'high';

  const handleShockwave = () => {
    unlockAudio();
    triggerShockwave({ x: 0, y: 0 });
    playFoley('shockwave');
  };

  const handleToggleVoxel = () => {
    unlockAudio();
    setVoxelSnap(!voxelSnap);
    playFoley('voxel-snap');
  };

  return (
    <section
      id="hero"
      data-section="hero"
      className={cn(
        'relative flex min-h-[100dvh] items-center overflow-hidden border-b border-white/[0.08] px-6 py-20',
        className
      )}
    >
      {/* Atmospheric Obsidian glow (SceneCanvas renders the single global PersonaParticleField) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: showWebGLField
            ? `radial-gradient(ellipse 60% 40% at 50% 25%, ${config.tokens.surfaceTint}, transparent 70%)`
            : `radial-gradient(ellipse 65% 45% at 50% 25%, ${config.tokens.surfaceTint}, transparent 70%), radial-gradient(ellipse 40% 30% at 80% 70%, ${config.tokens.accentGlow}, transparent 75%)`,
        }}
      />

      {/* Subtle bottom vignette for legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07070a]/30 via-transparent to-[#07070a]/90"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl">
        <div className="grid grid-cols-1 items-end gap-12 lg:grid-cols-12">
          {/* Primary Editorial Hero Column */}
          <div className="lg:col-span-8">
            {/* Telemetry Eyebrow */}
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#0c0d11]/85 px-3 py-1 font-mono text-[11px] text-zinc-300 backdrop-blur-md">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: config.tokens.accentPrimary,
                    boxShadow: `0 0 8px ${config.tokens.accentPrimary}`,
                  }}
                />
                <span>{profile?.name || 'Sam Adrian'}</span>
                <span className="text-zinc-600">/</span>
                <span style={{ color: config.tokens.accentSecondary }}>
                  {config.name}
                </span>
              </span>

              {profile?.available && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/[0.06] px-2.5 py-1 font-mono text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  Available
                </span>
              )}
            </div>

            {/* Kinetic Display Headline */}
            <div className={cn('transition-opacity duration-300', isAdapting && 'opacity-70')}>
              <SplitTextReveal
                key={`hero-headline-${persona}-${headline}`}
                as="h1"
                text={headline}
                splitBy="words"
                duration={0.4}
                className="font-display text-4xl font-semibold tracking-tight text-zinc-50 text-balance sm:text-6xl lg:text-7xl"
              />
            </div>

            <MarkdownRenderer
              content={subheadline}
              inline
              className={cn(
                'mt-6 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg',
                'transition-opacity duration-300',
                isAdapting && 'opacity-70'
              )}
            />

            {/* Primary & Secondary CTAs */}
            <div className="mt-9 flex flex-wrap items-center gap-3">
              {isExternalHref(resolvedCtaHref) || isResumeDownload ? (
                <a
                  href={resolvedCtaHref}
                  target={isExternalHref(resolvedCtaHref) ? '_blank' : undefined}
                  rel={isExternalHref(resolvedCtaHref) ? 'noopener noreferrer' : undefined}
                  download={isResumeDownload ? true : undefined}
                  data-track="hero-cta-primary"
                  onClick={() => playFoley('click')}
                  className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-medium text-[#07070a] transition-opacity hover:opacity-90"
                  style={{ backgroundColor: config.tokens.accentPrimary }}
                >
                  {isResumeDownload ? (
                    <Download className="h-4 w-4" aria-hidden="true" />
                  ) : null}
                  <span>{ctaText}</span>
                  {isExternalHref(resolvedCtaHref) ? (
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  )}
                </a>
              ) : (
                <Link
                  href={resolvedCtaHref}
                  data-track="hero-cta-primary"
                  onClick={() => playFoley('click')}
                  className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-medium text-[#07070a] transition-opacity hover:opacity-90"
                  style={{ backgroundColor: config.tokens.accentPrimary }}
                >
                  <span>{ctaText}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}

              {secondaryCtaText && secondaryCtaHref && (
                isExternalHref(secondaryCtaHref) ? (
                  <a
                    href={secondaryCtaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-track="hero-cta-secondary"
                    onClick={() => playFoley('click')}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#0c0d11]/85 px-5 py-3 text-sm font-medium text-zinc-200 backdrop-blur-md transition-colors hover:border-white/[0.22] hover:text-white"
                  >
                    <span>{secondaryCtaText}</span>
                    <ArrowUpRight className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                  </a>
                ) : (
                  <Link
                    href={secondaryCtaHref}
                    data-track="hero-cta-secondary"
                    onClick={() => playFoley('click')}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#0c0d11]/85 px-5 py-3 text-sm font-medium text-zinc-200 backdrop-blur-md transition-colors hover:border-white/[0.22] hover:text-white"
                  >
                    <span>{secondaryCtaText}</span>
                  </Link>
                )
              )}
            </div>

            {/* Gamer Shader-Physics Interactive Controls */}
            {persona === 'gamer' && (
              <div
                data-no-shockwave
                className="mt-8 inline-flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0c0d11]/85 p-2 backdrop-blur-md"
              >
                <span className="px-2 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Shader Playground
                </span>

                <button
                  type="button"
                  onClick={handleToggleVoxel}
                  aria-pressed={voxelSnap}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors cursor-pointer',
                    voxelSnap
                      ? 'border-[var(--border-accent)] bg-white/[0.1] text-white'
                      : 'border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                  )}
                >
                  <Grid3X3
                    className="h-3.5 w-3.5"
                    style={{ color: config.tokens.accentPrimary }}
                    aria-hidden="true"
                  />
                  <span>Voxel Snap: {voxelSnap ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShockwave}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 font-mono text-xs text-zinc-200 transition-colors hover:bg-white/[0.08] cursor-pointer"
                >
                  <Zap
                    className="h-3.5 w-3.5"
                    style={{ color: config.tokens.accentPrimary }}
                    aria-hidden="true"
                  />
                  <span>Shockwave Pulse</span>
                </button>

                <span className="px-2 font-mono text-[11px] text-zinc-500 tabular-nums">
                  {activeFps} FPS · {(particleCount / 1000).toFixed(0)}k pts · Click canvas
                </span>
              </div>
            )}
          </div>

          {/* Right Technical Telemetry Panel */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11]/80 p-5 backdrop-blur-md">
              <div className="flex items-center gap-3.5">
                {profile?.profileImageUrl ? (
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-white/[0.12]">
                    <Image
                      src={profile.profileImageUrl}
                      alt={profile.name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-[#12141b] font-display text-sm font-semibold"
                    style={{ color: config.tokens.accentPrimary }}
                  >
                    {(profile?.name || 'SA').slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-medium text-white">
                    {profile?.name || 'Sam Adrian'}
                  </div>
                  {profile?.location && (
                    <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-zinc-400">
                      <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{profile.location}</span>
                    </div>
                  )}
                </div>
              </div>

              <dl className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-4 font-mono text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-zinc-500">Perspective</dt>
                  <dd className="text-zinc-200">
                    {config.name}
                    {isLocked ? ' (Locked)' : confidence > 0 ? ` (${Math.round(confidence * 100)}%)` : ''}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-zinc-500">Field Topology</dt>
                  <dd className="uppercase text-zinc-200">{config.webglGeometry}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-zinc-500">Scroll Physics</dt>
                  <dd className="uppercase text-zinc-200">{config.scrollPhysics}</dd>
                </div>
                {(dbHero?.showStats || persona === 'gamer') && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-zinc-500">Shader Telemetry</dt>
                    <dd className="tabular-nums text-zinc-200">
                      {activeFps} FPS · {(particleCount / 1000).toFixed(0)}k pts
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
