'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { SplitTextRevealProps } from '@/lib/contracts/components';
import { useExperienceStore } from '@/stores/experience-store';
import { cn } from '@/lib/utils';

const OPTICAL_MASK_EASE = [0.16, 1, 0.3, 1] as const;
const MAX_REVEAL_DURATION_SEC = 0.44;

export function SplitTextReveal({
  children,
  text,
  as = 'div',
  splitBy = 'words',
  delay = 0,
  duration = 0.42,
  stagger,
  triggerOnScroll = false,
  className,
}: SplitTextRevealProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const storeReducedMotion = useExperienceStore((s) => s.reducedMotion);
  const shouldReduceMotion = Boolean(prefersReducedMotion || storeReducedMotion);

  const observerSupported =
    typeof window !== 'undefined' && typeof IntersectionObserver !== 'undefined';

  const [inView, setInView] = useState<boolean>(
    !triggerOnScroll || shouldReduceMotion || !observerSupported
  );

  useEffect(() => {
    if (!triggerOnScroll || shouldReduceMotion || !observerSupported || inView) {
      return;
    }

    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.unobserve(entry.target);
        }
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -40px 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [triggerOnScroll, shouldReduceMotion, observerSupported, inView]);

  const isVisible = shouldReduceMotion || !triggerOnScroll || !observerSupported || inView;
  const safeDuration = Math.min(Math.max(duration, 0.05), MAX_REVEAL_DURATION_SEC);
  const resolvedStagger =
    stagger ?? (splitBy === 'chars' ? 0.014 : splitBy === 'lines' ? 0.045 : 0.028);

  const sourceText = useMemo(() => {
    if (typeof text === 'string') return text;
    if (typeof children === 'string') return children;
    if (typeof children === 'number') return String(children);
    return null;
  }, [text, children]);

  const Tag = as;

  // Accessible & immediate path when reduced motion is active
  if (shouldReduceMotion) {
    return (
      <Tag ref={containerRef as React.Ref<never>} className={className}>
        {sourceText ?? children}
      </Tag>
    );
  }

  // Fallback optical mask for rich JSX children
  if (sourceText === null) {
    return (
      <Tag ref={containerRef as React.Ref<never>} className={cn('overflow-hidden', className)}>
        <motion.span
          className="block"
          initial={{ y: '104%', opacity: 0.01 }}
          animate={isVisible ? { y: '0%', opacity: 1 } : { y: '104%', opacity: 0.01 }}
          transition={{
            duration: safeDuration,
            delay,
            ease: OPTICAL_MASK_EASE,
          }}
        >
          {children}
        </motion.span>
      </Tag>
    );
  }

  if (splitBy === 'lines') {
    const lines = sourceText.split('\n');
    return (
      <Tag
        ref={containerRef as React.Ref<never>}
        aria-label={sourceText}
        className={className}
      >
        <span className="sr-only">{sourceText}</span>
        <span aria-hidden="true" className="block">
          {lines.map((line, index) => (
            <span key={index} className="block overflow-hidden">
              <motion.span
                className="block will-change-transform"
                initial={{ y: '106%', opacity: 0.01 }}
                animate={
                  isVisible ? { y: '0%', opacity: 1 } : { y: '106%', opacity: 0.01 }
                }
                transition={{
                  duration: safeDuration,
                  delay: delay + index * resolvedStagger,
                  ease: OPTICAL_MASK_EASE,
                }}
              >
                {line || '\u00A0'}
              </motion.span>
            </span>
          ))}
        </span>
      </Tag>
    );
  }

  if (splitBy === 'chars') {
    // Split by words first so wrapping never breaks mid-word
    const segments = sourceText.split(/(\s+)/);
    let charIndex = 0;

    return (
      <Tag
        ref={containerRef as React.Ref<never>}
        aria-label={sourceText}
        className={className}
      >
        <span className="sr-only">{sourceText}</span>
        <span aria-hidden="true">
          {segments.map((segment, segIdx) => {
            if (/^\s+$/.test(segment)) {
              return <span key={`ws-${segIdx}`}>{segment}</span>;
            }
            const chars = Array.from(segment);
            return (
              <span key={`word-${segIdx}`} className="inline-block whitespace-nowrap">
                {chars.map((char, cIdx) => {
                  const tokenDelay = delay + charIndex * resolvedStagger;
                  charIndex++;
                  return (
                    <span
                      key={`char-${segIdx}-${cIdx}`}
                      className="inline-block overflow-hidden align-bottom"
                    >
                      <motion.span
                        className="inline-block will-change-transform"
                        initial={{ y: '108%', opacity: 0.01 }}
                        animate={
                          isVisible
                            ? { y: '0%', opacity: 1 }
                            : { y: '108%', opacity: 0.01 }
                        }
                        transition={{
                          duration: safeDuration,
                          delay: tokenDelay,
                          ease: OPTICAL_MASK_EASE,
                        }}
                      >
                        {char}
                      </motion.span>
                    </span>
                  );
                })}
              </span>
            );
          })}
        </span>
      </Tag>
    );
  }

  // Default: split by words
  const wordSegments = sourceText.split(/(\s+)/);
  let wordIndex = 0;

  return (
    <Tag
      ref={containerRef as React.Ref<never>}
      aria-label={sourceText}
      className={className}
    >
      <span className="sr-only">{sourceText}</span>
      <span aria-hidden="true">
        {wordSegments.map((segment, idx) => {
          if (/^\s+$/.test(segment)) {
            return <span key={`ws-${idx}`}>{segment}</span>;
          }
          const tokenDelay = delay + wordIndex * resolvedStagger;
          wordIndex++;
          return (
            <span
              key={`w-${idx}`}
              className="inline-block overflow-hidden align-bottom"
            >
              <motion.span
                className="inline-block will-change-transform"
                initial={{ y: '108%', opacity: 0.01 }}
                animate={
                  isVisible ? { y: '0%', opacity: 1 } : { y: '108%', opacity: 0.01 }
                }
                transition={{
                  duration: safeDuration,
                  delay: tokenDelay,
                  ease: OPTICAL_MASK_EASE,
                }}
              >
                {segment}
              </motion.span>
            </span>
          );
        })}
      </span>
    </Tag>
  );
}
