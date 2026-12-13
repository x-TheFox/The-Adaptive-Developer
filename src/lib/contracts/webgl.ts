export type ExperienceQuality = 'high' | 'low';

export interface PointerNDC {
  x: number;
  y: number;
}

export interface WebGLTelemetry {
  scrollVelocity: number;
  scrollProgress: number;
  pointerNDC: PointerNDC;
  shockwaveAt: number;
  shockwaveOrigin: PointerNDC;
  voxelSnap: boolean;
  activeFps: number;
  particleCount: number;
}

export interface ExperienceStoreState {
  quality: ExperienceQuality;
  effectiveQuality: ExperienceQuality;
  reducedMotion: boolean;
  webglSupported: boolean;
  soundEnabled: boolean;
  commandPaletteOpen: boolean;
  activeSection: string | null;
  telemetry: WebGLTelemetry;
  setQuality: (quality: ExperienceQuality) => void;
  setReducedMotion: (reduced: boolean) => void;
  setWebglSupported: (supported: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;
  setActiveSection: (section: string | null) => void;
  updateTelemetry: (patch: Partial<WebGLTelemetry>) => void;
  triggerShockwave: (origin?: PointerNDC) => void;
  setVoxelSnap: (snap: boolean) => void;
}
