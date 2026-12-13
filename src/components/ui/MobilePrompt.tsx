'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Monitor, X } from 'lucide-react';
import { cn, detectDeviceType } from '@/lib/utils';

const MOBILE_PROMPT_KEY = 'portfolio_mobile_prompt_dismissed';

const emptySubscribe = () => () => {};

export function MobilePrompt() {
  const [isVisible, setIsVisible] = useState(false);
  const deviceType = useSyncExternalStore<'desktop' | 'mobile' | 'tablet'>(
    emptySubscribe,
    () => detectDeviceType(),
    () => 'desktop'
  );

  useEffect(() => {
    if (deviceType === 'desktop') return;

    const dismissed = sessionStorage.getItem(MOBILE_PROMPT_KEY);
    if (!dismissed) {
      const timer = setTimeout(() => setIsVisible(true), 3000);
      return () => clearTimeout(timer);
    }
  }, [deviceType]);

  const handleDismiss = () => {
    sessionStorage.setItem(MOBILE_PROMPT_KEY, 'true');
    setIsVisible(false);
  };

  if (deviceType === 'desktop' || !isVisible) return null;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className={cn(
            'fixed top-16 left-4 right-4 z-40 rounded-xl p-4',
            'border border-white/[0.1] bg-[#0c0d11]/95 backdrop-blur-lg shadow-2xl'
          )}
        >
          <button
            type="button"
            onClick={handleDismiss}
            className="absolute top-2.5 right-2.5 p-1 text-zinc-500 hover:text-white transition-colors cursor-pointer"
            aria-label="Dismiss desktop prompt"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-start gap-3 pr-5">
            <div
              className="rounded-lg border border-white/[0.08] bg-[#12141b] p-2 shrink-0"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Monitor className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                Full WebGL Canvas on Desktop
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Interactive 3D particle shaders and desktop scroll timelines adapt best on a larger screen.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="mt-3 w-full rounded-lg border border-white/[0.08] bg-white/[0.05] py-2 font-mono text-xs text-zinc-200 transition-colors hover:bg-white/[0.1] cursor-pointer"
          >
            Continue on {deviceType}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
