'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PageLoading } from '@/components/ui/PageLoading';
import { AnimateIn } from '@/components/animations/AnimateIn';

export function HeavyPageWrapper({
  children,
  delay = 0,
}: {
  children: React.ReactNode;
  delay?: number;
}) {
  const [showOverlay, setShowOverlay] = useState(true);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      setTimeout(() => setShowOverlay(false), delay);
    });
    return () => cancelAnimationFrame(rafId);
  }, [delay]);

  return (
    <div className="relative">
      <AnimateIn>{children}</AnimateIn>

      <AnimatePresence>
        {showOverlay && (
          <motion.div
            key="heavy-page-loading"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            className="absolute inset-0 z-50"
            style={{ pointerEvents: showOverlay ? 'auto' : 'none' }}
          >
            <PageLoading />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
