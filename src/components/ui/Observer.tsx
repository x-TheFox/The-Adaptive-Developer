'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Eye, Lock, Sparkles, CheckCircle2 } from 'lucide-react';
import { PERSONA_CONFIGS } from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { cn } from '@/lib/utils';

type ObserverState = 'idle' | 'analyzing' | 'locked' | 'adapted';

interface ObserverProps {
  className?: string;
}

export function Observer({ className }: ObserverProps) {
  const { isAdapting, persona, classification, isLocked } = usePersona();
  const config = PERSONA_CONFIGS[persona];

  const state: ObserverState = isAdapting
    ? 'analyzing'
    : isLocked
      ? 'locked'
      : classification?.confidence && classification.confidence > 0.6
        ? 'adapted'
        : 'idle';

  const label =
    state === 'analyzing'
      ? 'Classifying signal…'
      : state === 'locked'
        ? `${config.name} · Locked`
        : state === 'adapted'
          ? `${config.name} · ${Math.round((classification?.confidence ?? 0) * 100)}%`
          : 'Adaptive · Observing';

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={`${state}-${persona}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2 }}
        className={cn(
          'fixed bottom-16 left-4 z-30 hidden sm:flex items-center gap-2 rounded-full px-3 py-1.5',
          'border border-white/[0.08] bg-[#0c0d11]/85 backdrop-blur-md',
          'font-mono text-[11px] text-zinc-400 select-none',
          className
        )}
      >
        {state === 'analyzing' && (
          <Sparkles
            className="h-3 w-3 animate-spin"
            style={{ color: 'var(--accent-primary)' }}
            aria-hidden="true"
          />
        )}
        {state === 'locked' && (
          <Lock
            className="h-3 w-3"
            style={{ color: 'var(--accent-primary)' }}
            aria-hidden="true"
          />
        )}
        {state === 'adapted' && (
          <CheckCircle2
            className="h-3 w-3"
            style={{ color: 'var(--accent-primary)' }}
            aria-hidden="true"
          />
        )}
        {state === 'idle' && (
          <Eye className="h-3 w-3 text-zinc-500" aria-hidden="true" />
        )}
        <span className="tabular-nums">{label}</span>
      </motion.div>
    </AnimatePresence>
  );
}
