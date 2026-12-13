// Persona types detected by the ML + AI system
export type PersonaType =
  | 'recruiter'
  | 'engineer'
  | 'designer'
  | 'cto'
  | 'gamer'
  | 'curious';

export const PERSONA_TYPES = [
  'recruiter',
  'engineer',
  'designer',
  'cto',
  'gamer',
  'curious',
] as const satisfies readonly PersonaType[];

export type PersonaMood =
  | 'professional'
  | 'casual'
  | 'exploratory'
  | 'focused'
  | 'playful';

export type ScrollPhysics = 'calm' | 'cinematic';

export type WebGLGeometry =
  | 'ambient'
  | 'dag'
  | 'ribbon'
  | 'grid'
  | 'playground'
  | 'constellation';

export interface PersonaTokens {
  accentPrimary: string;
  accentSecondary: string;
  accentGlow: string;
  surfaceTint: string;
  borderAccent: string;
}

// Classification result from AI / vector classifier
export interface PersonaClassification {
  persona: PersonaType;
  confidence: number; // 0-1
  mood: PersonaMood;
  reasoning?: string;
}

// Persona display and adaptive behavior configuration
export interface PersonaConfig {
  id: PersonaType;
  name: string;
  description: string;
  primaryColor: string;
  tone: 'formal' | 'technical' | 'creative' | 'strategic' | 'playful' | 'friendly';
  priorities: string[]; // Sections to prioritize
  tokens: PersonaTokens; // Muted-saturated Obsidian Editorial-Technical palette
  scrollPhysics: ScrollPhysics;
  webglGeometry: WebGLGeometry;
}

// All persona configurations
export const PERSONA_CONFIGS: Record<PersonaType, PersonaConfig> = {
  recruiter: {
    id: 'recruiter',
    name: 'Recruiter',
    description: 'Talent acquisition professional',
    primaryColor: 'blue',
    tone: 'formal',
    priorities: ['resume', 'experience', 'skills', 'contact'],
    tokens: {
      accentPrimary: '#5B8DEF',
      accentSecondary: '#8FB2F5',
      accentGlow: 'rgba(91, 141, 239, 0.16)',
      surfaceTint: 'rgba(91, 141, 239, 0.05)',
      borderAccent: 'rgba(91, 141, 239, 0.24)',
    },
    scrollPhysics: 'calm',
    webglGeometry: 'ambient',
  },
  engineer: {
    id: 'engineer',
    name: 'Engineer',
    description: 'Software developer or technical professional',
    primaryColor: 'green',
    tone: 'technical',
    priorities: ['projects', 'code', 'skills', 'github'],
    tokens: {
      accentPrimary: '#3ECF8E',
      accentSecondary: '#74DFB0',
      accentGlow: 'rgba(62, 207, 142, 0.16)',
      surfaceTint: 'rgba(62, 207, 142, 0.05)',
      borderAccent: 'rgba(62, 207, 142, 0.24)',
    },
    scrollPhysics: 'cinematic',
    webglGeometry: 'dag',
  },
  designer: {
    id: 'designer',
    name: 'Designer',
    description: 'UX/UI or visual designer',
    primaryColor: 'purple',
    tone: 'creative',
    priorities: ['portfolio', 'case-studies', 'process', 'aesthetics'],
    tokens: {
      accentPrimary: '#9D7FEA',
      accentSecondary: '#C2B0F5',
      accentGlow: 'rgba(157, 127, 234, 0.16)',
      surfaceTint: 'rgba(157, 127, 234, 0.05)',
      borderAccent: 'rgba(157, 127, 234, 0.24)',
    },
    scrollPhysics: 'cinematic',
    webglGeometry: 'ribbon',
  },
  cto: {
    id: 'cto',
    name: 'CTO / Manager',
    description: 'Technical leader or engineering manager',
    primaryColor: 'amber',
    tone: 'strategic',
    priorities: ['architecture', 'leadership', 'methodology', 'scale'],
    tokens: {
      accentPrimary: '#D99B4E',
      accentSecondary: '#EBBF82',
      accentGlow: 'rgba(217, 155, 78, 0.16)',
      surfaceTint: 'rgba(217, 155, 78, 0.05)',
      borderAccent: 'rgba(217, 155, 78, 0.24)',
    },
    scrollPhysics: 'calm',
    webglGeometry: 'grid',
  },
  gamer: {
    id: 'gamer',
    name: 'Gamer',
    description: 'Gaming enthusiast or game developer',
    primaryColor: 'red',
    tone: 'playful',
    priorities: ['games', 'demos', 'interactive', 'fun'],
    tokens: {
      accentPrimary: '#E26D69',
      accentSecondary: '#EE9B98',
      accentGlow: 'rgba(226, 109, 105, 0.18)',
      surfaceTint: 'rgba(226, 109, 105, 0.05)',
      borderAccent: 'rgba(226, 109, 105, 0.26)',
    },
    scrollPhysics: 'cinematic',
    webglGeometry: 'playground',
  },
  curious: {
    id: 'curious',
    name: 'Curious Visitor',
    description: 'General explorer',
    primaryColor: 'slate',
    tone: 'friendly',
    priorities: ['overview', 'highlights', 'about', 'explore'],
    tokens: {
      accentPrimary: '#7FA6C9',
      accentSecondary: '#A8C5DE',
      accentGlow: 'rgba(127, 166, 201, 0.15)',
      surfaceTint: 'rgba(127, 166, 201, 0.04)',
      borderAccent: 'rgba(127, 166, 201, 0.22)',
    },
    scrollPhysics: 'cinematic',
    webglGeometry: 'constellation',
  },
};

// Default persona for new visitors
export const DEFAULT_PERSONA: PersonaType = 'curious';
