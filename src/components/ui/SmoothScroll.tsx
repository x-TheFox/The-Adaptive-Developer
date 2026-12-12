'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { SmoothScrollProps } from '@/lib/contracts/components';
import {
  useExperienceStore,
  writeHighFrequencyTelemetry,
} from '@/stores/experience-store';

let scrollTriggerRegistered = false;

function ensureScrollTriggerRegistered() {
  if (typeof window !== 'undefined' && !scrollTriggerRegistered) {
    gsap.registerPlugin(ScrollTrigger);
    scrollTriggerRegistered = true;
  }
}

function readNativeScrollProgress(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const doc = document.documentElement;
  const maxScroll = Math.max(doc.scrollHeight - window.innerHeight, 0);
  if (maxScroll <= 0) return 0;
  return Math.min(1, Math.max(0, window.scrollY / maxScroll));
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

export function SmoothScroll({
  children,
  physics = 'cinematic',
  disabled = false,
  className,
}: SmoothScrollProps) {
  const lenisRef = useRef<Lenis | null>(null);
  const storeReducedMotion = useExperienceStore((s) => s.reducedMotion);
  const osReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );

  const isBypassed =
    disabled ||
    physics === 'calm' ||
    storeReducedMotion ||
    osReducedMotion;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    ensureScrollTriggerRegistered();
    document.documentElement.dataset.scrollPhysics = isBypassed ? 'calm' : 'cinematic';

    // Bypass Lenis & pinning for calm personas (recruiter/cto), disabled prop, or reduced motion
    if (isBypassed) {
      writeHighFrequencyTelemetry({
        scrollVelocity: 0,
        scrollProgress: readNativeScrollProgress(),
      });

      const handleNativeScroll = () => {
        ScrollTrigger.update();
        writeHighFrequencyTelemetry({
          scrollVelocity: 0,
          scrollProgress: readNativeScrollProgress(),
        });
      };

      window.addEventListener('scroll', handleNativeScroll, { passive: true });
      return () => {
        window.removeEventListener('scroll', handleNativeScroll);
      };
    }

    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.1,
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
    });

    lenisRef.current = lenis;

    const unsubscribeScroll = lenis.on('scroll', (instance: Lenis) => {
      ScrollTrigger.update();
      writeHighFrequencyTelemetry({
        scrollVelocity: instance.velocity,
        scrollProgress: Number.isFinite(instance.progress) ? instance.progress : 0,
      });
    });

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      gsap.ticker.lagSmoothing(500, 33);
      unsubscribeScroll();
      lenis.destroy();
      lenisRef.current = null;
      writeHighFrequencyTelemetry({ scrollVelocity: 0 });
    };
  }, [isBypassed]);

  if (className) {
    return <div className={className}>{children}</div>;
  }

  return <>{children}</>;
}
