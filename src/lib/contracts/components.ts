import type { ReactNode } from 'react';
import type { UIMessage } from 'ai';
import type { PersonaType, ScrollPhysics, WebGLGeometry } from '@/types/persona';
import type { BehaviorEvent } from '@/types/behavior';
import type { Project } from '@/lib/notion/projects';
import type { ArchitectureDoc } from '@/lib/notion/architecture';
import type { ExperienceQuality } from './webgl';

export type FoleyEventName =
  | 'hover'
  | 'click'
  | 'persona-shift'
  | 'shockwave'
  | 'palette-open'
  | 'palette-select'
  | 'voxel-snap'
  | 'chat-open'
  | 'chat-message';

// @webgl-motion component contracts
export interface SceneCanvasProps {
  persona?: PersonaType;
  quality?: ExperienceQuality;
  enablePostProcessing?: boolean;
  className?: string;
  onReady?: () => void;
  children?: ReactNode;
}

export interface PersonaParticleFieldProps {
  persona: PersonaType;
  geometry?: WebGLGeometry;
  quality?: ExperienceQuality;
  particleCount?: number;
  accentColor?: string;
  secondaryColor?: string;
  interactive?: boolean;
}

export interface ProjectPlaneViewProps {
  project?: Project;
  imageUrl?: string;
  title?: string;
  slug?: string;
  active?: boolean;
  isHovered?: boolean;
  accentColor?: string;
  className?: string;
  onClick?: () => void;
}

export interface ArchitectureFlythroughProps {
  docs?: ArchitectureDoc[];
  activeSlug?: string;
  persona?: PersonaType;
  accentColor?: string;
  onSelectDoc?: (slug: string) => void;
  className?: string;
}

export interface SplitTextRevealProps {
  children?: ReactNode;
  text?: string;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div';
  splitBy?: 'chars' | 'words' | 'lines';
  delay?: number;
  duration?: number;
  stagger?: number;
  triggerOnScroll?: boolean;
  className?: string;
}

export interface MotionShellProps {
  children: ReactNode;
  initialPersona?: PersonaType;
  initialQuality?: ExperienceQuality;
  enableWebGL?: boolean;
  enableSmoothScroll?: boolean;
  className?: string;
}

export interface SmoothScrollProps {
  children: ReactNode;
  physics?: ScrollPhysics;
  disabled?: boolean;
  className?: string;
}

// @ai-tracking component contracts
export interface ChatWidgetProps {
  persona?: PersonaType;
  navigationHistory?: string[];
  defaultOpen?: boolean;
  enabled?: boolean;
  initialMessages?: UIMessage[];
  className?: string;
  onOpenChange?: (open: boolean) => void;
}

export interface BehaviorTrackerProps {
  enabled?: boolean;
  onSessionReady?: (sessionId: string) => void;
  onTrackEvent?: (event: BehaviorEvent) => void;
}

export interface ConsentBannerProps {
  onConsent?: (given: boolean) => void;
  className?: string;
}
