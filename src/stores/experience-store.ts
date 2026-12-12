import { create } from 'zustand';
import type {
  ExperienceQuality,
  ExperienceStoreState,
  PointerNDC,
  WebGLTelemetry,
} from '@/lib/contracts/webgl';

const INITIAL_TELEMETRY: WebGLTelemetry = {
  scrollVelocity: 0,
  scrollProgress: 0,
  pointerNDC: { x: 0, y: 0 },
  shockwaveAt: 0,
  shockwaveOrigin: { x: 0, y: 0 },
  voxelSnap: false,
  activeFps: 60,
  particleCount: 0,
};

/**
 * Shared mutable telemetry reference read inside R3F `useFrame` loops and
 * written on high-frequency pointer/scroll events without causing React re-renders.
 */
export const webglTelemetryRef: { current: WebGLTelemetry } = {
  current: {
    ...INITIAL_TELEMETRY,
    pointerNDC: { ...INITIAL_TELEMETRY.pointerNDC },
    shockwaveOrigin: { ...INITIAL_TELEMETRY.shockwaveOrigin },
  },
};

function syncTelemetryInPlace(patch: Partial<WebGLTelemetry>): void {
  if (patch.pointerNDC) {
    webglTelemetryRef.current.pointerNDC = { ...patch.pointerNDC };
  }
  if (patch.shockwaveOrigin) {
    webglTelemetryRef.current.shockwaveOrigin = { ...patch.shockwaveOrigin };
  }
  if (patch.scrollVelocity !== undefined) {
    webglTelemetryRef.current.scrollVelocity = patch.scrollVelocity;
  }
  if (patch.scrollProgress !== undefined) {
    webglTelemetryRef.current.scrollProgress = patch.scrollProgress;
  }
  if (patch.shockwaveAt !== undefined) {
    webglTelemetryRef.current.shockwaveAt = patch.shockwaveAt;
  }
  if (patch.voxelSnap !== undefined) {
    webglTelemetryRef.current.voxelSnap = patch.voxelSnap;
  }
  if (patch.activeFps !== undefined) {
    webglTelemetryRef.current.activeFps = patch.activeFps;
  }
  if (patch.particleCount !== undefined) {
    webglTelemetryRef.current.particleCount = patch.particleCount;
  }
}

/**
 * Mutate high-frequency telemetry (pointerNDC, scrollVelocity, scrollProgress)
 * without triggering any Zustand subscriber notification or React re-render.
 */
export function writeHighFrequencyTelemetry(
  patch: Pick<Partial<WebGLTelemetry>, 'scrollVelocity' | 'scrollProgress' | 'pointerNDC'>
): void {
  syncTelemetryInPlace(patch);
  const storeTelemetry = useExperienceStore.getState().telemetry;
  if (storeTelemetry !== webglTelemetryRef.current) {
    if (patch.scrollVelocity !== undefined) {
      storeTelemetry.scrollVelocity = patch.scrollVelocity;
    }
    if (patch.scrollProgress !== undefined) {
      storeTelemetry.scrollProgress = patch.scrollProgress;
    }
    if (patch.pointerNDC) {
      storeTelemetry.pointerNDC = webglTelemetryRef.current.pointerNDC;
    }
  }
}

export const useExperienceStore = create<ExperienceStoreState>((set, get) => ({
  quality: 'high',
  effectiveQuality: 'high',
  reducedMotion: false,
  webglSupported: true,
  soundEnabled: false,
  commandPaletteOpen: false,
  activeSection: null,
  telemetry: webglTelemetryRef.current,

  setQuality: (quality: ExperienceQuality) =>
    set({
      quality,
      effectiveQuality: quality,
    }),

  setReducedMotion: (reduced: boolean) =>
    set({
      reducedMotion: reduced,
    }),

  setWebglSupported: (supported: boolean) =>
    set({
      webglSupported: supported,
    }),

  setSoundEnabled: (enabled: boolean) =>
    set({
      soundEnabled: enabled,
    }),

  toggleSound: () =>
    set((state) => ({
      soundEnabled: !state.soundEnabled,
    })),

  setCommandPaletteOpen: (open: boolean) =>
    set({
      commandPaletteOpen: open,
    }),

  toggleCommandPalette: () =>
    set((state) => ({
      commandPaletteOpen: !state.commandPaletteOpen,
    })),

  setActiveSection: (section: string | null) =>
    set({
      activeSection: section,
    }),

  updateTelemetry: (patch: Partial<WebGLTelemetry>) => {
    syncTelemetryInPlace(patch);
    const storeTelemetry = get().telemetry;
    if (storeTelemetry !== webglTelemetryRef.current) {
      Object.assign(storeTelemetry, {
        ...patch,
        pointerNDC: webglTelemetryRef.current.pointerNDC,
        shockwaveOrigin: webglTelemetryRef.current.shockwaveOrigin,
      });
    }

    // Only notify React subscribers for discrete HUD telemetry updates, never for
    // high-frequency pointer/scroll streams.
    const shouldNotify =
      patch.voxelSnap !== undefined ||
      patch.activeFps !== undefined ||
      patch.particleCount !== undefined;

    if (shouldNotify) {
      set({
        telemetry: {
          ...webglTelemetryRef.current,
          pointerNDC: { ...webglTelemetryRef.current.pointerNDC },
          shockwaveOrigin: { ...webglTelemetryRef.current.shockwaveOrigin },
        },
      });
    }
  },

  triggerShockwave: (origin?: PointerNDC) => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const resolvedOrigin: PointerNDC = origin
      ? { x: origin.x, y: origin.y }
      : { ...webglTelemetryRef.current.pointerNDC };

    syncTelemetryInPlace({
      shockwaveAt: now,
      shockwaveOrigin: resolvedOrigin,
    });

    const storeTelemetry = get().telemetry;
    if (storeTelemetry !== webglTelemetryRef.current) {
      storeTelemetry.shockwaveAt = now;
      storeTelemetry.shockwaveOrigin = webglTelemetryRef.current.shockwaveOrigin;
    }
  },

  setVoxelSnap: (snap: boolean) => {
    syncTelemetryInPlace({ voxelSnap: snap });
    set({
      telemetry: {
        ...webglTelemetryRef.current,
        pointerNDC: { ...webglTelemetryRef.current.pointerNDC },
        shockwaveOrigin: { ...webglTelemetryRef.current.shockwaveOrigin },
      },
    });
  },
}));
