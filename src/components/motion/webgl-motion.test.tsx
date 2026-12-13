// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, renderHook } from '@testing-library/react';
import {
  useExperienceStore,
  webglTelemetryRef,
  writeHighFrequencyTelemetry,
} from '@/stores/experience-store';
import { SplitTextReveal } from './SplitTextReveal';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { SmoothScroll } from '@/components/ui/SmoothScroll';

const lenisConstructorSpy = vi.fn();
const lenisDestroySpy = vi.fn();

vi.mock('lenis', () => {
  return {
    default: class MockLenis {
      options: unknown;
      velocity = 0;
      progress = 0;
      constructor(opts: unknown) {
        this.options = opts;
        lenisConstructorSpy(opts);
      }
      on() {
        return () => {};
      }
      raf() {}
      destroy() {
        lenisDestroySpy();
      }
    },
  };
});

function mockMatchMedia(matchesReduceMotion: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? matchesReduceMotion : false,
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

describe('experience-store & motion subsystem', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMatchMedia(false);
    useExperienceStore.setState({
      quality: 'high',
      effectiveQuality: 'high',
      reducedMotion: false,
      webglSupported: true,
      soundEnabled: false,
      commandPaletteOpen: false,
      activeSection: null,
    });
  });

  it('mutates pointer/scroll telemetry without triggering Zustand subscribers', () => {
    const subscriber = vi.fn();
    const unsub = useExperienceStore.subscribe(subscriber);

    writeHighFrequencyTelemetry({
      scrollVelocity: 12.5,
      scrollProgress: 0.42,
      pointerNDC: { x: 0.25, y: -0.75 },
    });
    useExperienceStore.getState().updateTelemetry({
      scrollVelocity: 18.2,
      pointerNDC: { x: -0.4, y: 0.6 },
    });
    useExperienceStore.getState().triggerShockwave({ x: 0.1, y: 0.2 });

    expect(subscriber).not.toHaveBeenCalled();
    expect(webglTelemetryRef.current.scrollVelocity).toBe(18.2);
    expect(webglTelemetryRef.current.pointerNDC).toEqual({ x: -0.4, y: 0.6 });
    expect(webglTelemetryRef.current.shockwaveOrigin).toEqual({ x: 0.1, y: 0.2 });
    expect(webglTelemetryRef.current.shockwaveAt).toBeGreaterThan(0);

    // Discrete voxelSnap toggle DOES notify React UI subscribers
    useExperienceStore.getState().setVoxelSnap(true);
    expect(subscriber).toHaveBeenCalledTimes(1);
    expect(useExperienceStore.getState().telemetry.voxelSnap).toBe(true);

    unsub();
  });

  it('renders SplitTextReveal cleanly with accessible text across split modes and reduced-motion bypass', () => {
    mockMatchMedia(false);
    useExperienceStore.getState().setReducedMotion(false);

    const { rerender } = render(
      <SplitTextReveal as="h2" text="Adaptive Interface" splitBy="words" />
    );
    const wordsHeading = screen.getByRole('heading', {
      level: 2,
      name: 'Adaptive Interface',
    });
    expect(wordsHeading.getAttribute('aria-label')).toBe('Adaptive Interface');
    expect(wordsHeading.querySelector('.sr-only')?.textContent).toBe('Adaptive Interface');

    rerender(<SplitTextReveal as="h1" text="Obsidian Motion" splitBy="chars" />);
    const charsHeading = screen.getByRole('heading', {
      level: 1,
      name: 'Obsidian Motion',
    });
    expect(charsHeading.getAttribute('aria-label')).toBe('Obsidian Motion');

    rerender(<SplitTextReveal as="h3" text={'Line One\nLine Two'} splitBy="lines" />);
    const linesHeading = screen.getByRole('heading', {
      level: 3,
      name: 'Line One\nLine Two',
    });
    expect(linesHeading.getAttribute('aria-label')).toBe('Line One\nLine Two');

    // Reduced motion bypass renders direct accessible text without split spans
    useExperienceStore.getState().setReducedMotion(true);
    rerender(<SplitTextReveal as="h1" text="Systems Architecture" splitBy="chars" />);
    const heading = screen.getByRole('heading', {
      level: 1,
      name: 'Systems Architecture',
    });
    expect(heading.textContent).toBe('Systems Architecture');
    expect(heading.querySelector('.sr-only')).toBeNull();
  });

  it('reveals immediately in useScrollReveal when reducedMotion is active', () => {
    useExperienceStore.getState().setReducedMotion(true);
    const { result } = renderHook(() => useScrollReveal());
    expect(result.current.isRevealed).toBe(true);
    expect(result.current.reducedMotion).toBe(true);
  });

  it('bypasses Lenis when physics is calm or disabled, and initializes when cinematic', () => {
    render(
      <SmoothScroll physics="calm">
        <div>Calm Content</div>
      </SmoothScroll>
    );
    expect(lenisConstructorSpy).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.scrollPhysics).toBe('calm');

    render(
      <SmoothScroll physics="cinematic" disabled>
        <div>Disabled Content</div>
      </SmoothScroll>
    );
    expect(lenisConstructorSpy).not.toHaveBeenCalled();

    render(
      <SmoothScroll physics="cinematic">
        <div>Cinematic Content</div>
      </SmoothScroll>
    );
    expect(lenisConstructorSpy).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.scrollPhysics).toBe('cinematic');
  });
});
