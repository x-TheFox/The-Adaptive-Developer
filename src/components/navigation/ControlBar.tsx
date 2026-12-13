'use client';

import { Grid3X3, SlidersHorizontal, Volume2, VolumeX, Zap } from 'lucide-react';
import { usePersona } from '@/hooks/usePersona';
import { useExperienceStore } from '@/stores/experience-store';
import { playFoley, unlockAudio } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

export function ControlBar() {
  const { persona } = usePersona();
  const quality = useExperienceStore((s) => s.quality);
  const effectiveQuality = useExperienceStore((s) => s.effectiveQuality);
  const setQuality = useExperienceStore((s) => s.setQuality);
  const soundEnabled = useExperienceStore((s) => s.soundEnabled);
  const toggleSound = useExperienceStore((s) => s.toggleSound);
  const voxelSnap = useExperienceStore((s) => s.telemetry.voxelSnap);
  const activeFps = useExperienceStore((s) => s.telemetry.activeFps);
  const particleCount = useExperienceStore((s) => s.telemetry.particleCount);
  const setVoxelSnap = useExperienceStore((s) => s.setVoxelSnap);
  const triggerShockwave = useExperienceStore((s) => s.triggerShockwave);

  const handleToggleQuality = () => {
    const next = quality === 'high' ? 'low' : 'high';
    setQuality(next);
    playFoley('click');
  };

  const handleToggleAudio = () => {
    const nextEnabled = !soundEnabled;
    toggleSound();
    if (nextEnabled) {
      unlockAudio();
      playFoley('click');
    }
  };

  const handleToggleVoxelSnap = () => {
    setVoxelSnap(!voxelSnap);
    playFoley('voxel-snap');
  };

  const handleShockwavePulse = () => {
    triggerShockwave({ x: 0, y: 0 });
    playFoley('shockwave');
  };

  const autoDowngraded = quality === 'high' && effectiveQuality === 'low';

  return (
    <div
      role="region"
      aria-label="Experience telemetry controls"
      data-no-shockwave
      className={cn(
        'fixed bottom-4 left-4 z-40 max-w-[calc(100vw-5.5rem)]',
        'flex flex-wrap items-center gap-1 rounded-full p-1',
        'border border-white/[0.08] bg-[#0c0d11]/88 backdrop-blur-xl shadow-2xl shadow-black/70'
      )}
    >
      {/* Quality Toggle */}
      <button
        type="button"
        onClick={handleToggleQuality}
        aria-pressed={effectiveQuality === 'high'}
        aria-label={`Graphics quality: ${effectiveQuality}. Click to toggle.`}
        className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 font-mono text-[11px] text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
      >
        <SlidersHorizontal
          className="h-3 w-3"
          style={{ color: 'var(--accent-primary)' }}
          aria-hidden="true"
        />
        <span>
          Quality:{' '}
          <strong className="font-medium text-white">
            {effectiveQuality === 'high' ? 'High' : 'Low'}
          </strong>
          {autoDowngraded ? ' (Auto)' : ''}
        </span>
      </button>

      <span className="h-3.5 w-px bg-white/[0.08]" aria-hidden="true" />

      {/* Audio Toggle */}
      <button
        type="button"
        onClick={handleToggleAudio}
        aria-pressed={soundEnabled}
        aria-label={`Procedural audio: ${soundEnabled ? 'On' : 'Off'}. Click to toggle.`}
        className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 font-mono text-[11px] text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
      >
        {soundEnabled ? (
          <Volume2
            className="h-3 w-3"
            style={{ color: 'var(--accent-primary)' }}
            aria-hidden="true"
          />
        ) : (
          <VolumeX className="h-3 w-3 text-zinc-500" aria-hidden="true" />
        )}
        <span>
          Audio:{' '}
          <strong className="font-medium text-white">
            {soundEnabled ? 'On' : 'Off'}
          </strong>
        </span>
      </button>

      {/* Gamer Shader-Physics Controls */}
      {persona === 'gamer' && (
        <>
          <span className="h-3.5 w-px bg-white/[0.08]" aria-hidden="true" />

          <button
            type="button"
            onClick={handleToggleVoxelSnap}
            aria-pressed={voxelSnap}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 font-mono text-[11px] transition-colors cursor-pointer',
              voxelSnap
                ? 'bg-white/[0.12] text-white'
                : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
            )}
          >
            <Grid3X3
              className="h-3 w-3"
              style={{ color: voxelSnap ? 'var(--accent-primary)' : undefined }}
              aria-hidden="true"
            />
            <span>Voxel Snap</span>
          </button>

          <button
            type="button"
            onClick={handleShockwavePulse}
            title="Click anywhere on canvas or press here to emit shockwave"
            className="hidden md:inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 font-mono text-[11px] text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
          >
            <Zap
              className="h-3 w-3"
              style={{ color: 'var(--accent-primary)' }}
              aria-hidden="true"
            />
            <span>Shockwave</span>
          </button>

          <span className="hidden lg:inline-flex items-center px-2 font-mono text-[10px] text-zinc-500 tabular-nums">
            {activeFps} FPS · {(particleCount / 1000).toFixed(0)}k
          </span>
        </>
      )}
    </div>
  );
}
