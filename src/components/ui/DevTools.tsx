'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bug,
  X,
  User,
  Briefcase,
  Code,
  Palette,
  Building2,
  Gamepad2,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import { usePersona } from '@/hooks/usePersona';
import { PERSONA_CONFIGS, type PersonaType } from '@/types/persona';
import { useExperienceStore } from '@/stores/experience-store';
import { cn } from '@/lib/utils';

const PERSONAS: {
  type: PersonaType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: 'recruiter', label: 'Recruiter', icon: Briefcase },
  { type: 'engineer', label: 'Engineer', icon: Code },
  { type: 'designer', label: 'Designer', icon: Palette },
  { type: 'cto', label: 'CTO', icon: Building2 },
  { type: 'gamer', label: 'Gamer', icon: Gamepad2 },
  { type: 'curious', label: 'Curious', icon: HelpCircle },
];

export function DevTools() {
  const [isOpen, setIsOpen] = useState(false);
  const {
    persona,
    confidence,
    forcedPersona,
    forcePersona,
    refreshPersona,
    isAdapting,
    manualPersona,
  } = usePersona();
  const effectiveQuality = useExperienceStore((s) => s.effectiveQuality);
  const activeFps = useExperienceStore((s) => s.telemetry.activeFps);

  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'fixed bottom-28 left-4 z-50 flex h-9 w-9 items-center justify-center rounded-full',
          'border border-white/[0.12] bg-[#0c0d11]/95 text-zinc-200 shadow-xl transition-colors hover:border-white/[0.25] hover:text-white cursor-pointer',
          forcedPersona && 'ring-2 ring-amber-400/80'
        )}
        aria-label="Toggle developer persona inspector"
        title="Dev Persona Inspector"
      >
        <Bug className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, x: -16, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -16, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-40 left-4 z-50 w-72 rounded-xl border border-white/[0.1] bg-[#0c0d11]/95 p-4 shadow-2xl backdrop-blur-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bug
                  className="h-4 w-4"
                  style={{ color: 'var(--accent-primary)' }}
                  aria-hidden="true"
                />
                <span className="font-mono text-xs font-medium text-white">
                  Dev Inspector
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close dev inspector"
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mb-3 rounded-lg border border-white/[0.08] bg-[#12141b] p-3">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <User className="h-3 w-3" aria-hidden="true" />
                  Active Persona
                </span>
                <span className="tabular-nums">
                  {effectiveQuality} · {activeFps} fps
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-white capitalize">
                  {persona}
                </span>
                <span className="font-mono text-xs text-zinc-400 tabular-nums">
                  {Math.round(confidence * 100)}% ·{' '}
                  {forcedPersona
                    ? 'dev-forced'
                    : manualPersona !== 'auto'
                      ? 'url-locked'
                      : 'auto'}
                </span>
              </div>
            </div>

            <div className="mb-3">
              <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Force Override (Dev)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {PERSONAS.map(({ type, label, icon: Icon }) => {
                  const active = forcedPersona === type;
                  const cfg = PERSONA_CONFIGS[type];
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => forcePersona(active ? null : type)}
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-lg border p-2 text-[11px] transition-colors cursor-pointer',
                        active
                          ? 'border-white/25 bg-white/[0.1] text-white'
                          : 'border-white/[0.06] bg-white/[0.02] text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span
                        style={active ? { color: cfg.tokens.accentPrimary } : undefined}
                      >
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => forcePersona(null)}
                disabled={!forcedPersona}
                className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-zinc-300 transition-colors hover:bg-white/[0.08] disabled:opacity-40 cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => void refreshPersona()}
                disabled={isAdapting}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs font-medium text-[#07070a] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <RefreshCw
                  className={cn('h-3 w-3', isAdapting && 'animate-spin')}
                  aria-hidden="true"
                />
                Classify
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
