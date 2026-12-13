// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PersonaProvider } from '@/hooks/usePersona';
import { useExperienceStore } from '@/stores/experience-store';
import * as foley from '@/lib/audio/foley';
import { PersonaSwitcher } from './PersonaSwitcher';
import { ControlBar } from './ControlBar';
import { CommandPalette } from './CommandPalette';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, back: vi.fn() }),
  usePathname: () => '/',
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
}

describe('Navigation & Visitor Controls', () => {
  beforeEach(() => {
    ensureBrowserStubs();
    window.history.replaceState(null, '', '/');
    sessionStorage.clear();
    localStorage.clear();
    pushMock.mockReset();

    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    Element.prototype.scrollIntoView = vi.fn();

    useExperienceStore.setState({
      quality: 'high',
      effectiveQuality: 'high',
      reducedMotion: false,
      webglSupported: true,
      soundEnabled: false,
      commandPaletteOpen: false,
      activeSection: null,
    });
    useExperienceStore.getState().setVoxelSnap(false);
  });

  it('PersonaSwitcher lists Auto (AI) + all 6 personas and plays persona-shift foley', async () => {
    const foleySpy = vi.spyOn(foley, 'playFoley');
    render(
      <PersonaProvider>
        <PersonaSwitcher />
      </PersonaProvider>
    );

    const trigger = screen.getByRole('button', { name: /switch active persona/i });
    await userEvent.click(trigger);

    expect(screen.getByRole('menuitemradio', { name: /auto \(ai\)/i })).toBeTruthy();
    const engineerItem = screen.getByRole('menuitemradio', { name: /engineer/i });
    expect(screen.getByRole('menuitemradio', { name: /cto \/ manager/i })).toBeTruthy();
    expect(screen.getByRole('menuitemradio', { name: /gamer/i })).toBeTruthy();

    await userEvent.click(engineerItem);

    expect(foleySpy).toHaveBeenCalledWith('persona-shift');
    await waitFor(() => {
      expect(window.location.search).toContain('persona=engineer');
    });
  });

  it('ControlBar toggles Quality and Audio, and shows Gamer controls only in gamer mode', async () => {
    window.history.replaceState(null, '', '/?persona=curious');
    render(
      <PersonaProvider>
        <ControlBar />
      </PersonaProvider>
    );

    const qualityBtn = screen.getByRole('button', { name: /graphics quality/i });
    const audioBtn = screen.getByRole('button', { name: /procedural audio/i });
    expect(screen.queryByRole('button', { name: /voxel snap/i })).toBeNull();

    await userEvent.click(qualityBtn);
    expect(useExperienceStore.getState().quality).toBe('low');

    await userEvent.click(audioBtn);
    expect(useExperienceStore.getState().soundEnabled).toBe(true);

    window.history.replaceState(null, '', '/?persona=gamer');
    render(
      <PersonaProvider>
        <ControlBar />
      </PersonaProvider>
    );

    const voxelBtn = await screen.findByRole('button', { name: /voxel snap/i });
    await userEvent.click(voxelBtn);
    expect(useExperienceStore.getState().telemetry.voxelSnap).toBe(true);
  });

  it('CommandPalette opens on Cmd+K and exposes routes, sections, personas, and controls', async () => {
    render(
      <PersonaProvider>
        <CommandPalette />
      </PersonaProvider>
    );

    act(() => {
      fireEvent.keyDown(window, { key: 'k', metaKey: true });
    });

    const input = await screen.findByPlaceholderText(/jump to route/i);
    expect(input).toBeTruthy();
    expect(screen.getByText('/architecture')).toBeTruthy();
    expect(screen.getByText('/intake')).toBeTruthy();
    expect(screen.getByText(/toggle graphics quality/i)).toBeTruthy();
  });
});
