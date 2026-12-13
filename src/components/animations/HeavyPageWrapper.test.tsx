// @vitest-environment jsdom
import React, { act, type HTMLAttributes, type ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('framer-motion', () => {
  return {
    motion: {
      div: (props: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) =>
        React.createElement('div', props, props.children),
    },
    AnimatePresence: ({ children }: { children?: ReactNode }) => children,
  };
});

import { HeavyPageWrapper } from './HeavyPageWrapper';

interface RafGlobal {
  requestAnimationFrame?: (cb: FrameRequestCallback) => number;
  __rafMock?: boolean;
}

describe('HeavyPageWrapper', () => {
  afterEach(() => {
    vi.useRealTimers();
    const g = globalThis as unknown as RafGlobal;
    if (g.__rafMock) {
      delete g.requestAnimationFrame;
      delete g.__rafMock;
    }
  });

  it('shows overlay initially and hides after mount', async () => {
    const g = globalThis as unknown as RafGlobal;
    g.requestAnimationFrame = (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    };
    g.__rafMock = true;

    render(
      <HeavyPageWrapper delay={0}>
        <div data-testid="content">Page Content</div>
      </HeavyPageWrapper>
    );

    expect(screen.getByText(/loading/i)).toBeTruthy();
    expect(screen.getByTestId('content')).toBeTruthy();

    await act(async () => Promise.resolve());

    await waitFor(() => {
      expect(screen.queryByText(/loading/i)).toBeNull();
    });

    expect(screen.getByTestId('content')).toBeTruthy();
  });
});
