'use client';

import { useEffect, useRef } from 'react';
import { useExperienceStore, webglTelemetryRef } from '@/stores/experience-store';
import { playFoley } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

export interface MinimapSection {
  id: string;
  label: string;
}

interface ScrollMinimapProps {
  sections: MinimapSection[];
  className?: string;
}

export function ScrollMinimap({ sections, className }: ScrollMinimapProps) {
  const activeSection = useExperienceStore((s) => s.activeSection);
  const progressBarRef = useRef<HTMLDivElement>(null);

  // Sync activeSection via IntersectionObserver
  useEffect(() => {
    if (typeof window === 'undefined' || sections.length === 0) return;

    const elements = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('id');
          if (id) {
            useExperienceStore.getState().setActiveSection(id);
          }
        }
      },
      {
        rootMargin: '-30% 0px -45% 0px',
        threshold: [0.05, 0.2, 0.5],
      }
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [sections]);

  // Direct DOM scroll progress sync (zero React re-renders)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;

    const updateBar = () => {
      const bar = progressBarRef.current;
      if (bar) {
        const doc = document.documentElement;
        const maxScroll = Math.max(doc.scrollHeight - window.innerHeight, 0);
        const domProgress =
          maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
        const progress =
          webglTelemetryRef.current.scrollProgress > 0
            ? webglTelemetryRef.current.scrollProgress
            : domProgress;
        bar.style.transform = `scaleY(${Math.max(0.04, progress)})`;
      }
      rafId = 0;
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateBar);
      }
    };

    updateBar();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (sections.length === 0) return null;

  const jumpTo = (id: string) => {
    playFoley('click');
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <aside
      aria-label="Section scroll minimap"
      className={cn(
        'fixed right-4 top-[40%] z-30 -translate-y-1/2 hidden xl:flex items-center gap-3 group/minimap select-none',
        className
      )}
    >
      <nav className="flex flex-col items-end gap-2">
        {sections.map((section) => {
          const isActive = (activeSection ?? sections[0]?.id) === section.id;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => jumpTo(section.id)}
              aria-label={`Jump to ${section.label}`}
              aria-current={isActive ? 'location' : undefined}
              className="group/tick flex items-center gap-2 py-0.5 cursor-pointer"
            >
              <span
                className={cn(
                  'rounded border border-white/[0.08] bg-[#0c0d11]/95 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider transition-opacity duration-200',
                  'opacity-0 group-hover/minimap:opacity-100 group-focus-within/minimap:opacity-100',
                  isActive
                    ? 'text-zinc-100 opacity-100'
                    : 'text-zinc-500 group-hover/tick:text-zinc-200'
                )}
              >
                {section.label}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'block h-px transition-[width,background-color] duration-200',
                  isActive
                    ? 'w-5'
                    : 'w-2.5 bg-white/25 group-hover/tick:w-4 group-hover/tick:bg-white/60'
                )}
                style={
                  isActive
                    ? { backgroundColor: 'var(--accent-primary)' }
                    : undefined
                }
              />
            </button>
          );
        })}
      </nav>

      {/* Continuous scroll progress hairline */}
      <div
        aria-hidden="true"
        className="relative h-32 w-[2px] overflow-hidden rounded-full bg-white/[0.08]"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-top rounded-full transition-transform duration-75"
          style={{
            backgroundColor: 'var(--accent-primary)',
            transform: 'scaleY(0.04)',
          }}
        />
      </div>
    </aside>
  );
}
