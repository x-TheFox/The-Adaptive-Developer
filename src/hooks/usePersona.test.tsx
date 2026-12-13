// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { PersonaProvider, usePersona } from './usePersona';
import { useExperienceStore } from '@/stores/experience-store';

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
}

function wrapper({ children }: { children: ReactNode }) {
  return <PersonaProvider>{children}</PersonaProvider>;
}

describe('usePersona', () => {
  beforeEach(() => {
    ensureBrowserStubs();
    window.history.replaceState(null, '', '/');
    localStorage.clear();
    sessionStorage.clear();
    document.documentElement.removeAttribute('data-persona');
    useExperienceStore.setState({
      quality: 'high',
      effectiveQuality: 'high',
      reducedMotion: false,
      webglSupported: false,
      soundEnabled: false,
      commandPaletteOpen: false,
      activeSection: null,
    });
    useExperienceStore.getState().setVoxelSnap(false);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts non-blocking and hydrates ?persona= query param lock to sessionStorage and <html>', async () => {
    window.history.replaceState(null, '', '/?persona=engineer');

    const { result } = renderHook(() => usePersona(), { wrapper });

    expect(result.current.isLoading).toBe(false);

    await waitFor(() => {
      expect(result.current.persona).toBe('engineer');
    });

    expect(result.current.isLocked).toBe(true);
    expect(result.current.manualPersona).toBe('engineer');
    expect(sessionStorage.getItem('portfolio_manual_persona')).toBe('engineer');
    expect(document.documentElement.getAttribute('data-persona')).toBe('engineer');
    expect(document.documentElement.getAttribute('data-scroll-physics')).toBe('cinematic');
  });

  it('syncs setManualPersona to URL, sessionStorage, DOM, and resets gamer voxelSnap when leaving gamer', async () => {
    const { result } = renderHook(() => usePersona(), { wrapper });

    act(() => {
      result.current.setManualPersona('gamer');
    });

    await waitFor(() => {
      expect(result.current.persona).toBe('gamer');
    });
    expect(window.location.search).toContain('persona=gamer');
    expect(sessionStorage.getItem('portfolio_manual_persona')).toBe('gamer');

    act(() => {
      useExperienceStore.getState().setVoxelSnap(true);
    });
    expect(useExperienceStore.getState().telemetry.voxelSnap).toBe(true);

    act(() => {
      result.current.setManualPersona('cto');
    });

    await waitFor(() => {
      expect(result.current.persona).toBe('cto');
    });
    expect(window.location.search).toContain('persona=cto');
    expect(document.documentElement.getAttribute('data-scroll-physics')).toBe('calm');
    expect(useExperienceStore.getState().telemetry.voxelSnap).toBe(false);

    act(() => {
      result.current.setManualPersona('auto');
    });

    await waitFor(() => {
      expect(result.current.isLocked).toBe(false);
    });
    expect(sessionStorage.getItem('portfolio_manual_persona')).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('does not trigger background AI classification without tracking consent or when locked', async () => {
    vi.useFakeTimers();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 })
    );

    renderHook(() => usePersona(), { wrapper });

    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    window.history.replaceState(null, '', '/?persona=designer');
    localStorage.setItem('portfolio_tracking_consent', 'true');
    const { result } = renderHook(() => usePersona(), { wrapper });
    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(result.current.persona).toBe('designer');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
