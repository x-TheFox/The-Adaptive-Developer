'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Lock, Sparkles } from 'lucide-react';
import {
  PERSONA_CONFIGS,
  PERSONA_TYPES,
  type PersonaType,
} from '@/types/persona';
import { usePersona } from '@/hooks/usePersona';
import { playFoley, unlockAudio } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

const PERSONA_SUBTITLES: Record<PersonaType, string> = {
  recruiter: 'Impact · Timeline · CV',
  engineer: 'Stack · DAG · Architecture',
  designer: 'Craft · Case Studies · Ribbon',
  cto: 'Systems · Grid · Leadership',
  gamer: 'WebGL · Shaders · Playground',
  curious: 'Overview · Constellation',
};

interface PersonaSwitcherProps {
  className?: string;
  align?: 'left' | 'right';
}

export function PersonaSwitcher({
  className,
  align = 'right',
}: PersonaSwitcherProps) {
  const {
    persona,
    manualPersona,
    isLocked,
    confidence,
    setManualPersona,
  } = usePersona();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeConfig = PERSONA_CONFIGS[persona];

  const handleSelect = (next: PersonaType | 'auto') => {
    unlockAudio();
    playFoley('persona-shift');
    setManualPersona(next);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => {
          playFoley('click');
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Switch active persona (current: ${activeConfig.name})`}
        data-track="persona-switcher-trigger"
        className={cn(
          'inline-flex h-8 items-center gap-2 rounded-full px-3 text-xs transition-colors',
          'border border-white/[0.08] bg-[#0c0d11]/90 text-zinc-200',
          'hover:border-white/[0.18] hover:text-white cursor-pointer'
        )}
      >
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full shrink-0"
          style={{
            backgroundColor: activeConfig.tokens.accentPrimary,
            boxShadow: `0 0 8px ${activeConfig.tokens.accentPrimary}`,
          }}
        />
        <span className="font-mono text-[11px] tracking-tight whitespace-nowrap">
          {manualPersona === 'auto' ? `Auto · ${activeConfig.name}` : activeConfig.name}
        </span>
        {isLocked ? (
          <Lock className="h-3 w-3 text-zinc-500" aria-hidden="true" />
        ) : null}
        <ChevronDown
          className={cn(
            'h-3 w-3 text-zinc-500 transition-transform duration-200',
            open && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Visitor persona modes"
          className={cn(
            'absolute top-full mt-2 w-64 rounded-xl p-1.5 z-50',
            'border border-white/[0.1] bg-[#0c0d11]/95 backdrop-blur-xl shadow-2xl shadow-black/70',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-white/[0.06] mb-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Perspective (?persona=)
            </span>
            <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
              {manualPersona === 'auto'
                ? confidence > 0
                  ? `${Math.round(confidence * 100)}% AI`
                  : 'Adaptive'
                : 'Locked'}
            </span>
          </div>

          <button
            type="button"
            role="menuitemradio"
            aria-checked={manualPersona === 'auto'}
            onClick={() => handleSelect('auto')}
            className={cn(
              'w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
              manualPersona === 'auto'
                ? 'bg-white/[0.07] text-white'
                : 'text-zinc-300 hover:bg-white/[0.04] hover:text-white'
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--accent-primary)' }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs font-medium">Auto (AI)</div>
                <div className="font-mono text-[10px] text-zinc-500 truncate">
                  Adapts from consent-enabled signals
                </div>
              </div>
            </div>
            {manualPersona === 'auto' && (
              <Check className="h-3.5 w-3.5 shrink-0 text-zinc-200" aria-hidden="true" />
            )}
          </button>

          <div className="my-1 h-px bg-white/[0.06]" />

          <div className="space-y-0.5">
            {PERSONA_TYPES.map((type) => {
              const cfg = PERSONA_CONFIGS[type];
              const isSelected = manualPersona === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => handleSelect(type)}
                  data-track={`persona-switch-${type}`}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-white/[0.08] text-white'
                      : 'text-zinc-300 hover:bg-white/[0.04] hover:text-white'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: cfg.tokens.accentPrimary }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium">{cfg.name}</div>
                      <div className="font-mono text-[10px] text-zinc-500 truncate">
                        {PERSONA_SUBTITLES[type]}
                      </div>
                    </div>
                  </div>
                  {isSelected && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: cfg.tokens.accentPrimary }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
