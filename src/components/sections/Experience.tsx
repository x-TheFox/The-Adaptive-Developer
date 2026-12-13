'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { Building2, Calendar, ChevronRight, MapPin, Users } from 'lucide-react';
import { PERSONA_CONFIGS, type PersonaType } from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { useExperienceStore } from '@/stores/experience-store';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';
import { cn } from '@/lib/utils';
import type { ExperienceData } from './types';

let gsapRegistered = false;
function ensureGsapRegistered() {
  if (
    !gsapRegistered &&
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function'
  ) {
    gsap.registerPlugin(ScrollTrigger, useGSAP);
    gsapRegistered = true;
  }
}

interface ExperienceProps {
  experiences?: ExperienceData[];
  className?: string;
}

const PERSONA_EXP_CONFIG: Record<
  PersonaType,
  {
    showAchievements: boolean;
    showTech: boolean;
    showTeamSize: boolean;
    title: string;
    subtitle: string;
  }
> = {
  recruiter: {
    showAchievements: true,
    showTech: true,
    showTeamSize: true,
    title: 'Experience',
    subtitle: 'Career progression, shipped outcomes, and team impact.',
  },
  engineer: {
    showAchievements: true,
    showTech: true,
    showTeamSize: false,
    title: 'Engineering History',
    subtitle: 'Production systems, technical depth, and architecture ownership.',
  },
  designer: {
    showAchievements: true,
    showTech: false,
    showTeamSize: false,
    title: 'Craft & Practice',
    subtitle: 'How product systems and visual execution evolved across roles.',
  },
  cto: {
    showAchievements: true,
    showTech: true,
    showTeamSize: true,
    title: 'Leadership & Scale',
    subtitle: 'Organizational scope, technical strategy, and delivery reliability.',
  },
  gamer: {
    showAchievements: false,
    showTech: true,
    showTeamSize: false,
    title: 'Track Record',
    subtitle: 'Real-time systems, interactive graphics, and shipped engineering.',
  },
  curious: {
    showAchievements: true,
    showTech: true,
    showTeamSize: false,
    title: 'Experience',
    subtitle: 'Timeline of engineering roles and product contributions.',
  },
};

export function Experience({ experiences = [], className }: ExperienceProps) {
  const { persona, isAdapting } = usePersona();
  const reducedMotion = useExperienceStore((s) => s.reducedMotion);

  const personaConfig = PERSONA_CONFIGS[persona];
  const config = PERSONA_EXP_CONFIG[persona];
  const isCinematicHorizontal =
    personaConfig.scrollPhysics === 'cinematic' &&
    !reducedMotion &&
    experiences.length > 1;

  const sectionRef = useRef<HTMLElement>(null);
  const pinContainerRef = useRef<HTMLDivElement>(null);
  const horizontalTrackRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      ensureGsapRegistered();
      if (!isCinematicHorizontal || typeof window.matchMedia !== 'function') return;
      const pinEl = pinContainerRef.current;
      const trackEl = horizontalTrackRef.current;
      if (!pinEl || !trackEl) return;

      const mm = gsap.matchMedia();

      mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        const getScrollDistance = () =>
          Math.max(0, trackEl.scrollWidth - pinEl.clientWidth + 48);

        if (getScrollDistance() <= 0) return;

        gsap.to(trackEl, {
          x: () => -getScrollDistance(),
          ease: 'none',
          scrollTrigger: {
            trigger: pinEl,
            start: 'top 12%',
            end: () => `+=${getScrollDistance()}`,
            pin: true,
            scrub: 0.75,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });
      });

      return () => mm.revert();
    },
    { scope: sectionRef, dependencies: [isCinematicHorizontal, experiences.length, persona] }
  );

  return (
    <section
      ref={sectionRef}
      id="experience"
      data-section="experience"
      className={cn(
        'relative border-b border-white/[0.08] py-24 px-6',
        isAdapting && 'opacity-75 transition-opacity duration-200',
        className
      )}
    >
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-12 flex flex-col justify-between gap-4 border-b border-white/[0.06] pb-8 md:flex-row md:items-end">
          <div>
            <div className="mb-2 font-mono text-xs uppercase tracking-wider text-zinc-500">
              {personaConfig.scrollPhysics === 'calm'
                ? 'Chronological Ledger'
                : 'Scroll-Scrubbed Timeline'}
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {config.title}
            </h2>
            <p className="mt-2 max-w-2xl text-base text-zinc-400">
              {config.subtitle}
            </p>
          </div>
          {experiences.length > 0 && (
            <div className="font-mono text-xs text-zinc-500 tabular-nums">
              {experiences.length} {experiences.length === 1 ? 'role' : 'roles'}
            </div>
          )}
        </div>

        {/* Empty State */}
        {experiences.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-10 text-center">
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              No experience entries published yet
            </p>
            <p className="mt-2 text-sm text-zinc-400">
              Add roles in Admin Studio or via MCP to populate the timeline.
            </p>
          </div>
        ) : isCinematicHorizontal ? (
          <>
            {/* Desktop Horizontal Scrubbed Timeline */}
            <div ref={pinContainerRef} className="hidden lg:block overflow-hidden">
              <div
                ref={horizontalTrackRef}
                className="flex gap-6 will-change-transform pb-4"
              >
                {experiences.map((exp, idx) => (
                  <div key={exp.id} className="w-[460px] shrink-0">
                    <ExperienceCard
                      experience={exp}
                      config={config}
                      index={idx}
                      accentColor={personaConfig.tokens.accentPrimary}
                      layout="horizontal"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Mobile / Tablet Vertical Timeline Fallback */}
            <div className="space-y-6 lg:hidden">
              {experiences.map((exp, idx) => (
                <ExperienceCard
                  key={exp.id}
                  experience={exp}
                  config={config}
                  index={idx}
                  accentColor={personaConfig.tokens.accentPrimary}
                  layout="vertical"
                />
              ))}
            </div>
          </>
        ) : (
          /* Calm Scannable Vertical Timeline (Recruiter / CTO / Reduced Motion) */
          <div className="relative space-y-6 before:absolute before:top-4 before:bottom-4 before:left-[11px] before:w-px before:bg-white/[0.08]">
            {experiences.map((exp, idx) => (
              <div key={exp.id} className="relative pl-9">
                <span
                  aria-hidden="true"
                  className="absolute left-[7px] top-7 h-2.5 w-2.5 rounded-full border border-[#07070a]"
                  style={{
                    backgroundColor: exp.current
                      ? personaConfig.tokens.accentPrimary
                      : 'rgba(255,255,255,0.28)',
                  }}
                />
                <ExperienceCard
                  experience={exp}
                  config={config}
                  index={idx}
                  accentColor={personaConfig.tokens.accentPrimary}
                  layout="vertical"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

interface ExperienceCardProps {
  experience: ExperienceData;
  config: (typeof PERSONA_EXP_CONFIG)[PersonaType];
  index: number;
  accentColor: string;
  layout: 'horizontal' | 'vertical';
}

function ExperienceCard({
  experience,
  config,
  index,
  accentColor,
  layout,
}: ExperienceCardProps) {
  return (
    <article
      className={cn(
        'flex h-full flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0c0d11] p-6 transition-colors hover:border-white/[0.16]',
        layout === 'horizontal' && 'min-h-[340px]'
      )}
    >
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs text-zinc-400">
            <span className="tabular-nums text-zinc-500">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="text-zinc-700">/</span>
            <span className="inline-flex items-center gap-1.5 text-zinc-300">
              <Building2 className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
              {experience.company}
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400 tabular-nums">
            <Calendar className="h-3 w-3 text-zinc-500" aria-hidden="true" />
            <span>{experience.period}</span>
            {experience.current && (
              <span
                className="rounded-full px-2 py-0.5 text-[10px]"
                style={{
                  color: accentColor,
                  backgroundColor: 'var(--surface-tint)',
                  border: '1px solid var(--border-accent)',
                }}
              >
                Current
              </span>
            )}
          </div>
        </div>

        <h3 className="font-display text-xl font-semibold text-white">
          {experience.role}
        </h3>

        {(experience.location || (config.showTeamSize && experience.teamSize)) && (
          <div className="mt-2 flex flex-wrap items-center gap-4 font-mono text-xs text-zinc-500">
            {experience.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                {experience.location}
              </span>
            )}
            {config.showTeamSize && experience.teamSize && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Users className="h-3 w-3" aria-hidden="true" />
                {experience.teamSize}-person team
              </span>
            )}
          </div>
        )}

        {experience.description && (
          <MarkdownRenderer
            content={experience.description}
            compact
            className="mt-4 text-sm leading-relaxed text-zinc-400"
          />
        )}

        {config.showAchievements && experience.achievements.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-white/[0.06] pt-4">
            {experience.achievements.map((achievement, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-sm text-zinc-300"
              >
                <ChevronRight
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  style={{ color: accentColor }}
                  aria-hidden="true"
                />
                <MarkdownRenderer content={achievement} inline className="text-sm text-zinc-300" />
              </li>
            ))}
          </ul>
        )}
      </div>

      {config.showTech && experience.techStack.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-4">
          {experience.techStack.map((tech) => (
            <span
              key={tech}
              className="rounded border border-white/[0.08] bg-[#12141b] px-2 py-0.5 font-mono text-[11px] text-zinc-300"
            >
              {tech}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
