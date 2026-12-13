'use client';

import { useEffect, useRef, useCallback } from 'react';
import { nanoid } from 'nanoid';
import { throttle, generateFingerprint, detectDeviceType } from '@/lib/utils';
import type { BehaviorEvent, BehaviorEventType } from '@/types/behavior';
import type { BehaviorTrackerProps } from '@/lib/contracts/components';
import { useTrackingConsent } from './ConsentBanner';

const SESSION_KEY = 'portfolio_session_id';
const FLUSH_INTERVAL_MS = 5000;
const SCROLL_THROTTLE_MS = 1000;
const HOVER_THROTTLE_MS = 350;
const HOVER_COOLDOWN_MS = 4000;

function extractHoverPayload(target: Element): {
  section?: string;
  keywords: string[];
} | null {
  const keywordEl = target.closest('[data-track-keywords], [data-keyword]');
  const sectionEl = target.closest('[data-section], section[id]');

  const rawKeywords = keywordEl?.getAttribute('data-track-keywords') ?? '';
  const singleKeyword = keywordEl?.getAttribute('data-keyword') ?? '';
  const section =
    sectionEl?.getAttribute('data-section') || sectionEl?.getAttribute('id') || undefined;

  const keywords: string[] = [];
  if (rawKeywords) {
    for (const part of rawKeywords.split(',')) {
      const trimmed = part.trim();
      if (trimmed) keywords.push(trimmed);
    }
  }
  if (singleKeyword.trim()) {
    keywords.push(singleKeyword.trim());
  }
  if (keywordEl && keywords.length === 0) {
    const label = keywordEl.textContent?.trim();
    if (label && label.length <= 48) {
      keywords.push(label);
    }
  }

  if (!section && keywords.length === 0) {
    return null;
  }

  return { section, keywords };
}

export function BehaviorTracker({
  enabled: enabledProp,
  onSessionReady,
  onTrackEvent,
}: BehaviorTrackerProps) {
  const consent = useTrackingConsent();
  const enabled = enabledProp ?? consent === true;

  const sessionIdRef = useRef<string>('');
  const bufferRef = useRef<BehaviorEvent[]>([]);
  const pageLoadTimeRef = useRef<number>(0);
  const lastActivityRef = useRef<number>(0);
  const maxScrollDepthRef = useRef<number>(0);
  const navigationPathRef = useRef<string[]>([]);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverCooldownRef = useRef<Map<string, number>>(new Map());

  const onSessionReadyRef = useRef(onSessionReady);
  const onTrackEventRef = useRef(onTrackEvent);

  useEffect(() => {
    onSessionReadyRef.current = onSessionReady;
    onTrackEventRef.current = onTrackEvent;
  }, [onSessionReady, onTrackEvent]);

  const getSessionId = useCallback((): string => {
    if (sessionIdRef.current) return sessionIdRef.current;

    let sessionId: string | null = null;
    try {
      sessionId = localStorage.getItem(SESSION_KEY);
    } catch {
      sessionId = null;
    }

    if (!sessionId) {
      const fingerprint = generateFingerprint();
      sessionId = fingerprint !== 'server' ? `fp_${fingerprint}` : `rand_${nanoid()}`;
      try {
        localStorage.setItem(SESSION_KEY, sessionId);
      } catch {
        // Ignore storage errors in restricted environments
      }
    }

    sessionIdRef.current = sessionId;
    return sessionId;
  }, []);

  const queueEvent = useCallback(
    (type: BehaviorEventType, data: BehaviorEvent['data']) => {
      if (!enabled) return;

      const now = Date.now();
      const event: BehaviorEvent = {
        sessionId: getSessionId(),
        timestamp: now,
        type,
        data,
      };

      bufferRef.current.push(event);
      lastActivityRef.current = now;
      onTrackEventRef.current?.(event);
    },
    [enabled, getSessionId]
  );

  const flushEvents = useCallback(() => {
    if (bufferRef.current.length === 0) return;

    const events = [...bufferRef.current];
    bufferRef.current = [];
    const payload = JSON.stringify({
      events,
      deviceType: detectDeviceType(),
    });

    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon('/api/track', payload);
    } else {
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  }, []);

  const getScrollDepth = useCallback((): number => {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    return docHeight > 0 ? Math.round((scrollTop / docHeight) * 100) : 0;
  }, []);

  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }

    idleTimerRef.current = setTimeout(() => {
      const idleDuration = Date.now() - lastActivityRef.current;
      queueEvent('idle', { idleDuration });
    }, 30000);
  }, [queueEvent]);

  useEffect(() => {
    if (!enabled) return;

    const now = Date.now();
    pageLoadTimeRef.current = now;
    lastActivityRef.current = now;

    const sessionId = getSessionId();
    onSessionReadyRef.current?.(sessionId);

    const currentPath = window.location.pathname;
    if (navigationPathRef.current[navigationPathRef.current.length - 1] !== currentPath) {
      navigationPathRef.current.push(currentPath);
    }

    queueEvent('pageview', {
      path: currentPath,
      referrer: document.referrer,
    });

    const handleScroll = throttle(() => {
      const depth = getScrollDepth();
      if (depth > maxScrollDepthRef.current) {
        maxScrollDepthRef.current = depth;
      }
      queueEvent('scroll', { depth, maxDepth: maxScrollDepthRef.current });
      resetIdleTimer();
    }, SCROLL_THROTTLE_MS);

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const interactionEl = target.closest('[data-interaction]');
      if (interactionEl) {
        const rawInteraction = interactionEl.getAttribute('data-interaction') as
          | BehaviorEvent['data']['interactionType']
          | null;
        const section =
          interactionEl.closest('[data-section], section[id]')?.getAttribute('data-section') ||
          interactionEl.closest('section[id]')?.getAttribute('id') ||
          undefined;
        if (rawInteraction) {
          queueEvent('interaction', {
            interactionType: rawInteraction,
            section,
          });
        }
      }

      const element = target.closest('[data-track], a, button');
      if (element) {
        const trackId =
          element.getAttribute('data-track') ||
          element.getAttribute('href') ||
          element.tagName.toLowerCase();
        const section =
          element.closest('[data-section]')?.getAttribute('data-section') ||
          element.closest('section[id]')?.getAttribute('id') ||
          undefined;
        const rawTag = element.tagName.toLowerCase();
        const elementType: BehaviorEvent['data']['elementType'] =
          rawTag === 'a'
            ? 'link'
            : rawTag === 'button'
              ? 'button'
              : rawTag === 'code' || rawTag === 'pre'
                ? 'code'
                : 'other';

        queueEvent('click', {
          element: trackId,
          elementType,
          section,
          path: window.location.pathname,
        });
      }
      resetIdleTimer();
    };

    const handleMouseOver = throttle((e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target) return;

      const payload = extractHoverPayload(target);
      if (!payload) return;

      const key = `${payload.section ?? ''}|${payload.keywords.join(',')}`;
      const ts = Date.now();
      const lastSeenAt = hoverCooldownRef.current.get(key) ?? 0;
      if (ts - lastSeenAt < HOVER_COOLDOWN_MS) return;

      hoverCooldownRef.current.set(key, ts);
      queueEvent('hover', {
        section: payload.section,
        keywords: payload.keywords.length > 0 ? payload.keywords : undefined,
        duration: 250,
      });
    }, HOVER_THROTTLE_MS);

    const handleCustomInteraction = (e: Event) => {
      const custom = e as CustomEvent<{
        interactionType?: BehaviorEvent['data']['interactionType'];
        section?: string;
        keywords?: string[];
      }>;
      if (!custom.detail?.interactionType) return;
      queueEvent('interaction', {
        interactionType: custom.detail.interactionType,
        section: custom.detail.section,
        keywords: custom.detail.keywords,
      });
    };

    const handleMouseMove = throttle(() => {
      resetIdleTimer();
    }, 5000);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        const timeOnPage = Date.now() - pageLoadTimeRef.current;
        queueEvent('time', {
          timeOnPage,
          path: window.location.pathname,
        });
        flushEvents();
      } else {
        pageLoadTimeRef.current = Date.now();
      }
    };

    const handleBeforeUnload = () => {
      const timeOnPage = Date.now() - pageLoadTimeRef.current;
      queueEvent('time', {
        timeOnPage,
        totalTime: timeOnPage,
        path: window.location.pathname,
      });
      queueEvent('scroll', {
        depth: getScrollDepth(),
        maxDepth: maxScrollDepthRef.current,
      });
      flushEvents();
    };

    const handlePopState = () => {
      const newPath = window.location.pathname;
      const oldPath = navigationPathRef.current[navigationPathRef.current.length - 1];

      if (newPath !== oldPath) {
        navigationPathRef.current.push(newPath);
        queueEvent('navigation', {
          from: oldPath,
          to: newPath,
          sequence: [...navigationPathRef.current],
        });
        queueEvent('pageview', { path: newPath });
        maxScrollDepthRef.current = 0;
        pageLoadTimeRef.current = Date.now();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('click', handleClick);
    window.addEventListener('mouseover', handleMouseOver, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('portfolio:interaction', handleCustomInteraction);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);

    const flushInterval = setInterval(flushEvents, FLUSH_INTERVAL_MS);
    resetIdleTimer();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('mouseover', handleMouseOver);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('portfolio:interaction', handleCustomInteraction);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
      clearInterval(flushInterval);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      flushEvents();
    };
  }, [enabled, getSessionId, queueEvent, flushEvents, getScrollDepth, resetIdleTimer]);

  return null;
}

export function useTrackEvent() {
  const trackEvent = useCallback(
    (type: BehaviorEventType, data: BehaviorEvent['data']) => {
      if (typeof window === 'undefined') return;
      let sessionId: string | null = null;
      try {
        sessionId = localStorage.getItem(SESSION_KEY);
      } catch {
        return;
      }
      if (!sessionId) return;

      const event: BehaviorEvent = {
        sessionId,
        timestamp: Date.now(),
        type,
        data,
      };

      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: [event] }),
      }).catch(() => {});
    },
    []
  );

  return trackEvent;
}
