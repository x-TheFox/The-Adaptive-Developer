'use client';

import { useEffect, useRef } from 'react';
import { MotionConfig } from 'framer-motion';
import { DEFAULT_PERSONA, PERSONA_CONFIGS } from '@/types/persona';
import type { MotionShellProps } from '@/lib/contracts/components';
import { usePersona } from '@/hooks/usePersona';
import { useExperienceStore } from '@/stores/experience-store';
import { playFoley } from '@/lib/audio/foley';
import { SmoothScroll } from '@/components/ui/SmoothScroll';
import { SceneCanvasDynamic } from '@/components/webgl/SceneCanvasDynamic';
import { cn } from '@/lib/utils';

export function MotionShell({
  children,
  initialPersona,
  initialQuality,
  enableWebGL = true,
  enableSmoothScroll = true,
  className,
}: MotionShellProps) {
  const { persona: contextPersona, isLoading } = usePersona();
  const activePersona = isLoading
    ? (initialPersona ?? contextPersona ?? DEFAULT_PERSONA)
    : contextPersona;

  const effectiveQuality = useExperienceStore((s) => s.effectiveQuality);
  const previousPersonaRef = useRef(activePersona);
  const initializedQualityRef = useRef(false);

  // Sync optional initialQuality once on mount
  useEffect(() => {
    if (!initializedQualityRef.current && initialQuality) {
      initializedQualityRef.current = true;
      useExperienceStore.getState().setQuality(initialQuality);
    }
  }, [initialQuality]);

  // Sync OS reduced-motion preference globally
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    useExperienceStore.getState().setReducedMotion(mq.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      useExperienceStore.getState().setReducedMotion(event.matches);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Trigger subtle persona-shift harmonic chord when persona adapts (opt-in audio)
  useEffect(() => {
    if (previousPersonaRef.current !== activePersona) {
      previousPersonaRef.current = activePersona;
      playFoley('persona-shift');
    }
  }, [activePersona]);

  const personaConfig = PERSONA_CONFIGS[activePersona];
  const tokens = personaConfig.tokens;

  const shellStyle = {
    '--persona-accent': tokens.accentPrimary,
    '--persona-accent-secondary': tokens.accentSecondary,
    '--persona-glow': tokens.accentGlow,
    '--persona-surface-tint': tokens.surfaceTint,
    '--persona-border-accent': tokens.borderAccent,
  } as React.CSSProperties;

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-persona={activePersona}
        data-scroll-physics={personaConfig.scrollPhysics}
        style={shellStyle}
        className={cn('relative min-h-screen', className)}
      >
        {enableWebGL && (
          <SceneCanvasDynamic persona={activePersona} quality={effectiveQuality} />
        )}
        <SmoothScroll
          physics={personaConfig.scrollPhysics}
          disabled={!enableSmoothScroll}
          className="relative z-10"
        >
          {children}
        </SmoothScroll>
      </div>
    </MotionConfig>
  );
}
