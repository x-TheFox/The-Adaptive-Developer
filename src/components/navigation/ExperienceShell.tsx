'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { MotionShell } from '@/components/motion/MotionShell';
import { ConsentBanner } from '@/components/tracking/ConsentBanner';
import { BehaviorTracker } from '@/components/tracking/BehaviorTracker';
import { ChatWidget } from '@/components/chat/ChatWidget';
import { Observer } from '@/components/ui/Observer';
import { MobilePrompt } from '@/components/ui/MobilePrompt';
import { DevTools } from '@/components/ui/DevTools';
import { Navbar } from './Navbar';
import { CommandPalette } from './CommandPalette';
import { ControlBar } from './ControlBar';

interface ExperienceShellProps {
  children: ReactNode;
  chatEnabled: boolean;
}

export function ExperienceShell({ children, chatEnabled }: ExperienceShellProps) {
  const pathname = usePathname();
  const isChromeHidden =
    pathname?.startsWith('/admin') || pathname?.startsWith('/oauth');

  if (isChromeHidden) {
    return (
      <>
        {children}
        <CommandPalette />
      </>
    );
  }

  return (
    <MotionShell enableWebGL enableSmoothScroll>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-md focus:border focus:border-white/20 focus:bg-[#0c0d11] focus:px-3 focus:py-1.5 focus:font-mono focus:text-xs focus:text-white"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className="relative min-h-screen">
        {children}
      </main>
      <CommandPalette />
      <ControlBar />
      <ConsentBanner />
      <BehaviorTracker />
      <Observer />
      <MobilePrompt />
      {chatEnabled && <ChatWidget />}
      <DevTools />
    </MotionShell>
  );
}
