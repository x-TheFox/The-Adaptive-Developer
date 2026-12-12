import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useExperienceStore } from '@/stores/experience-store';

export interface UseScrollRevealOptions {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
}

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Reduced-motion-aware scroll reveal hook using IntersectionObserver.
 * Immediately reveals when `prefers-reduced-motion` is active or store `reducedMotion` is true.
 */
export function useScrollReveal(options: UseScrollRevealOptions = {}) {
  const {
    threshold = 0.08,
    rootMargin = '0px 0px -60px 0px',
    once = true,
  } = options;

  const ref = useRef<HTMLDivElement>(null);
  const storeReducedMotion = useExperienceStore((s) => s.reducedMotion);
  const osReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );

  const reducedMotion = storeReducedMotion || osReducedMotion;
  const [observedRevealed, setObservedRevealed] = useState(false);

  const observerUnsupported =
    typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined';

  useEffect(() => {
    if (reducedMotion || observerUnsupported) return;
    if (observedRevealed && once) return;

    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setObservedRevealed(true);
          if (once) {
            observer.unobserve(entry.target);
          }
        } else if (!once) {
          setObservedRevealed(false);
        }
      },
      {
        threshold,
        rootMargin,
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [observedRevealed, observerUnsupported, once, reducedMotion, rootMargin, threshold]);

  return {
    ref,
    isRevealed: reducedMotion || observerUnsupported || observedRevealed,
    reducedMotion,
  };
}
