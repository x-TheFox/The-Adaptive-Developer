import type { PersonaType } from '@/types/persona';

export interface HighlightData {
  label: string;
  value: string;
  icon?: string;
}

export interface AboutData {
  title: string | null;
  content: string | null;
  highlights: HighlightData[];
}

export interface ProfileData {
  name: string;
  email: string | null;
  bio: string | null;
  shortBio: string | null;
  profileImageUrl: string | null;
  resumeUrl: string | null;
  socialLinks: Record<string, string> | null;
  location: string | null;
  available: boolean;
}

export interface HeroContentData {
  persona: PersonaType;
  headline: string;
  subheadline: string;
  ctaText: string | null;
  ctaHref: string | null;
  secondaryCtaText: string | null;
  secondaryCtaHref: string | null;
  accentColor: string | null;
  showStats: boolean;
}

export interface ExperienceData {
  id: string;
  slug: string;
  company: string;
  role: string;
  period: string;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  current: boolean;
  description: string;
  achievements: string[];
  techStack: string[];
  teamSize: number | null;
  featured: boolean;
  sortOrder: number;
}

export interface SkillData {
  id?: string;
  name: string;
  level: number;
  category: string;
  years?: number | null;
  icon?: string | null;
  personas?: string[] | null;
}

export interface CertificateData {
  id: string;
  name: string;
  issuer: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  credentialId?: string | null;
  credentialUrl?: string | null;
  imageUrl?: string | null;
  skills: string[];
  featured?: boolean;
}
