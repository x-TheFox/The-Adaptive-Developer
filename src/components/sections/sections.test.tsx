// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERSONA_TYPES, type PersonaType } from '@/types/persona';
import { PersonaProvider } from '@/hooks/usePersona';
import { useExperienceStore } from '@/stores/experience-store';
import HomeClient from '@/app/HomeClient';
import { Hero } from './Hero';
import { About } from './About';
import { Experience } from './Experience';
import { Contact } from './Contact';
import type {
  AboutData,
  ExperienceData,
  HeroContentData,
  ProfileData,
} from './types';

vi.mock('@/components/webgl/ProjectPlaneView', () => ({
  ProjectPlaneView: ({ title }: { title?: string }) => (
    <div data-testid="mock-project-plane">{title}</div>
  ),
}));

vi.mock('@/components/webgl/ArchitectureFlythrough', () => ({
  ArchitectureFlythrough: () => <div data-testid="mock-arch-flythrough" />,
}));

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function ensureBrowserStubs() {
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    const current = globalThis[name];
    if (!current || typeof current.clear !== 'function') {
      const storage = createMemoryStorage();
      Object.defineProperty(window, name, { configurable: true, value: storage });
      Object.defineProperty(globalThis, name, { configurable: true, value: storage });
    }
  }
  if (typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }
  if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = class IntersectionObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
  }
}

function buildHeroMap(): Record<PersonaType, HeroContentData> {
  return PERSONA_TYPES.reduce<Record<PersonaType, HeroContentData>>(
    (acc, persona) => {
      acc[persona] = {
        persona,
        headline: `DB Headline ${persona}`,
        subheadline: `DB Subheadline ${persona}`,
        ctaText: 'Inspect Work',
        ctaHref: '#projects',
        secondaryCtaText: 'Read Spec',
        secondaryCtaHref: '/architecture',
        accentColor: null,
        showStats: persona === 'recruiter',
      };
      return acc;
    },
    {} as Record<PersonaType, HeroContentData>
  );
}

const SAMPLE_PROFILE: ProfileData = {
  name: 'Sam Adrian',
  email: 'sam@example.org',
  bio: 'Full-stack systems engineer.',
  shortBio: 'Full-stack engineer.',
  profileImageUrl: null,
  resumeUrl: null,
  socialLinks: { github: 'https://github.com/X-TheFox' },
  location: 'Chennai, IN',
  available: true,
};

const SAMPLE_ABOUT: AboutData = {
  title: 'About Sam',
  content: 'Building resilient distributed interfaces.',
  highlights: [{ label: 'Focus', value: 'Next.js & AI' }],
};

const SAMPLE_EXPERIENCES: ExperienceData[] = [
  {
    id: 'exp-1',
    slug: 'acme-systems',
    company: 'Acme Systems',
    role: 'Principal Systems Engineer',
    period: '2024 - Present',
    location: 'Remote',
    startDate: '2024-01',
    endDate: null,
    current: true,
    description: 'Architected unified real-time ingestion pipelines.',
    achievements: ['Cut P95 latency by 45%'],
    techStack: ['TypeScript', 'Postgres'],
    teamSize: 6,
    featured: true,
    sortOrder: 0,
  },
];

describe('Sections & HomeClient', () => {
  beforeEach(() => {
    ensureBrowserStubs();
    window.history.replaceState(null, '', '/');
    sessionStorage.clear();
    localStorage.clear();
    useExperienceStore.setState({
      quality: 'high',
      effectiveQuality: 'high',
      reducedMotion: false,
      webglSupported: false,
      soundEnabled: false,
      commandPaletteOpen: false,
      activeSection: null,
    });
  });

  it('Hero strictly consumes DB heroContent and renders Gamer shader controls in gamer mode', async () => {
    window.history.replaceState(null, '', '/?persona=gamer');
    const heroContent = buildHeroMap();

    render(
      <PersonaProvider>
        <Hero heroContent={heroContent} profile={SAMPLE_PROFILE} />
      </PersonaProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('DB Headline gamer')).toBeTruthy();
    });
    expect(screen.getByText('DB Subheadline gamer')).toBeTruthy();
    expect(screen.getByRole('button', { name: /voxel snap/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /shockwave pulse/i })).toBeTruthy();
    expect(screen.queryByTestId('mock-particle-field')).toBeNull();
  });

  it('Hero avoids falling back to missing /resume.pdf when profile.resumeUrl is absent', async () => {
    window.history.replaceState(null, '', '/?persona=recruiter');
    const heroContent = buildHeroMap();
    heroContent.recruiter = {
      ...heroContent.recruiter,
      ctaText: 'Download Resume',
      ctaHref: '/resume.pdf',
      secondaryCtaText: 'Resume PDF',
      secondaryCtaHref: '/resume.pdf',
    };

    render(
      <PersonaProvider>
        <Hero heroContent={heroContent} profile={SAMPLE_PROFILE} />
      </PersonaProvider>
    );

    const primaryLink = await screen.findByRole('link', { name: /view experience/i });
    expect(primaryLink.getAttribute('href')).toBe('#experience');
    expect(primaryLink.hasAttribute('download')).toBe(false);
    const secondaryLink = screen.getByRole('link', { name: /let's talk/i });
    expect(secondaryLink.getAttribute('href')).toBe('/intake');
  });

  it('Experience renders clean empty state without fake Tech Startup placeholders when empty', () => {
    render(
      <PersonaProvider>
        <Experience experiences={[]} />
      </PersonaProvider>
    );

    expect(screen.getByText(/no experience entries published yet/i)).toBeTruthy();
    expect(screen.queryByText(/Tech Startup/i)).toBeNull();
    expect(screen.queryByText(/Digital Agency/i)).toBeNull();
  });

  it('Contact avoids fake hello@example.com fallback when email is omitted', () => {
    render(
      <PersonaProvider>
        <Contact />
      </PersonaProvider>
    );

    expect(screen.queryByText(/hello@example\.com/i)).toBeNull();
    expect(screen.getByRole('link', { name: /start guided intake/i })).toBeTruthy();
  });

  it('HomeClient renders without blocking preloader and prioritizes Experience early for recruiter', async () => {
    window.history.replaceState(null, '', '/?persona=recruiter');
    const heroContent = buildHeroMap();

    const { container } = render(
      <PersonaProvider>
        <HomeClient
          heroContent={heroContent}
          experiences={SAMPLE_EXPERIENCES}
          projects={[]}
          caseStudies={[]}
          architectureDocs={[]}
          about={SAMPLE_ABOUT}
          profile={SAMPLE_PROFILE}
          skills={[]}
          certificates={[]}
        />
      </PersonaProvider>
    );

    expect(screen.queryByText(/personalizing your experience/i)).toBeNull();

    await waitFor(() => {
      expect(screen.getByText('Acme Systems')).toBeTruthy();
    });

    const sections = Array.from(container.querySelectorAll('section[data-section]')).map((el) =>
      el.getAttribute('data-section')
    );
    expect(sections[0]).toBe('hero');
    expect(sections[1]).toBe('experience');
  });

  it('About renders full Markdown (headings, bold, lists, inline code, and links)', () => {
    render(
      <PersonaProvider>
        <About
          title="About Me"
          content={`### Builder Focus\n\nDesigning **adaptive interfaces** with \`TypeScript\`.\n\n- Distributed telemetry\n- [Portfolio MCP](https://samadrian.pro/mcp)`}
          profile={SAMPLE_PROFILE}
        />
      </PersonaProvider>
    );

    expect(screen.getByRole('heading', { level: 3, name: /builder focus/i })).toBeTruthy();
    expect(screen.getByText('adaptive interfaces').tagName).toBe('STRONG');
    expect(screen.getByText('TypeScript').tagName).toBe('CODE');
    expect(screen.getByRole('link', { name: /portfolio mcp/i }).getAttribute('href')).toBe(
      'https://samadrian.pro/mcp'
    );
  });
});
