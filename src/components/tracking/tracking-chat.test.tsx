// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import type { UIMessage } from 'ai';
import { ChatWidget } from '@/components/chat/ChatWidget';
import { ConsentBanner } from './ConsentBanner';
import { BehaviorTracker } from './BehaviorTracker';

vi.mock('@/components/ui/MarkdownRenderer', () => ({
  MarkdownRenderer: ({ content }: { content: string }) => <div>{content}</div>,
}));

vi.mock('@/hooks/usePersona', () => ({
  usePersona: () => ({
    persona: 'engineer',
    confidence: 0.9,
    classification: { persona: 'engineer', confidence: 0.9, mood: 'focused' },
    isLoading: false,
    isAdapting: false,
    sessionId: 'test-session',
    refreshPersona: async () => {},
    forcePersona: () => {},
    forcedPersona: null,
  }),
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
      return store.has(key) ? store.get(key)! : null;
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

describe('ChatWidget, ConsentBanner & BehaviorTracker', () => {
  beforeEach(() => {
    const localMock = createMemoryStorage();
    const sessionMock = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', { configurable: true, value: localMock });
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: localMock });
    Object.defineProperty(window, 'sessionStorage', { configurable: true, value: sessionMock });
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: sessionMock });
    Element.prototype.scrollIntoView = vi.fn();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('respects enabled=false and renders live fetch_project_code tool badges in ChatWidget', () => {
    const { container } = render(<ChatWidget enabled={false} />);
    expect(container.firstChild).toBeNull();

    const initialMessages = [
      {
        id: 'm1',
        role: 'user',
        parts: [{ type: 'text', text: 'Inspect portfolio repo' }],
      },
      {
        id: 'm2',
        role: 'assistant',
        parts: [
          {
            type: 'tool-fetch_project_code',
            toolCallId: 'tc-1',
            state: 'input-available',
            input: { repo_name: 'portfolio' },
          },
          {
            type: 'tool-fetch_project_code',
            toolCallId: 'tc-2',
            state: 'output-available',
            input: { repo_name: 'adaptive-dev' },
            output: 'Summarized',
          },
          {
            type: 'text',
            text: 'Here is the architectural summary.',
          },
        ],
      },
    ] as unknown as UIMessage[];

    const onOpenChange = vi.fn();
    render(
      <ChatWidget
        persona="cto"
        defaultOpen
        initialMessages={initialMessages}
        onOpenChange={onOpenChange}
      />
    );

    expect(screen.getByText('Portfolio Assistant')).toBeTruthy();
    expect(screen.getByText('cto')).toBeTruthy();
    expect(screen.getByLabelText('Message assistant')).toBeTruthy();
    expect(screen.getByText(/Inspecting "portfolio"/)).toBeTruthy();
    expect(screen.getByText(/Context loaded \("adaptive-dev"\)/)).toBeTruthy();
    expect(screen.getByText('Here is the architectural summary.')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Close chat'));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    // CommandPalette 'open-chat' CustomEvent re-opens ChatWidget cleanly
    act(() => {
      window.dispatchEvent(new CustomEvent('open-chat'));
    });
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it('renders non-blocking ConsentBanner and invokes onConsent callback', () => {
    vi.useFakeTimers();
    const onConsent = vi.fn();
    render(<ConsentBanner onConsent={onConsent} />);

    act(() => {
      vi.advanceTimersByTime(1300);
    });

    expect(screen.getByText('Adaptive Experience')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Personalize' }));

    expect(onConsent).toHaveBeenCalledWith(true);
    expect(localStorage.getItem('portfolio_tracking_consent')).toBe('true');
  });

  it('BehaviorTracker emits onSessionReady and section/keyword hover & interaction events', () => {
    const onSessionReady = vi.fn();
    const onTrackEvent = vi.fn();

    render(
      <div>
        <BehaviorTracker
          enabled
          onSessionReady={onSessionReady}
          onTrackEvent={onTrackEvent}
        />
        <section data-section="architecture" id="architecture">
          <span data-track-keywords="WebGL, Shaders">WebGL Shaders</span>
          <button type="button" data-interaction="demo" data-track="play-demo">
            Play Demo
          </button>
        </section>
      </div>
    );

    expect(onSessionReady).toHaveBeenCalledTimes(1);
    expect(onTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'pageview',
      })
    );

    const badge = screen.getByText('WebGL Shaders');
    fireEvent.mouseOver(badge);

    expect(onTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'hover',
        data: expect.objectContaining({
          section: 'architecture',
          keywords: ['WebGL', 'Shaders'],
        }),
      })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Play Demo' }));
    expect(onTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'interaction',
        data: expect.objectContaining({
          interactionType: 'demo',
          section: 'architecture',
        }),
      })
    );
  });
});
