'use client';

import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, Shield, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ConsentBannerProps } from '@/lib/contracts/components';

const CONSENT_KEY = 'portfolio_tracking_consent';
const CONSENT_DISMISSED_KEY = 'portfolio_consent_dismissed';

function readConsentSnapshot(): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(CONSENT_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return null;
}

function readDismissedSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(CONSENT_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function subscribeConsentStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener('consent-change', handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener('consent-change', handler);
    window.removeEventListener('storage', handler);
  };
}

function persistConsent(given: boolean): void {
  try {
    localStorage.setItem(CONSENT_KEY, String(given));
  } catch {
    // Ignore storage errors
  }
  document.cookie = `${CONSENT_KEY}=${given}; max-age=31536000; path=/; SameSite=Lax`;
  window.dispatchEvent(new CustomEvent('consent-change', { detail: { given } }));
}

export function ConsentBanner({ onConsent, className }: ConsentBannerProps) {
  const consent = useSyncExternalStore(
    subscribeConsentStore,
    readConsentSnapshot,
    () => null
  );
  const dismissed = useSyncExternalStore(
    subscribeConsentStore,
    readDismissedSnapshot,
    () => false
  );
  const [readyToShow, setReadyToShow] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const onConsentRef = useRef(onConsent);

  useEffect(() => {
    onConsentRef.current = onConsent;
  }, [onConsent]);

  // Notify parent when existing stored consent is present on mount
  useEffect(() => {
    if (consent !== null) {
      onConsentRef.current?.(consent);
    }
  }, [consent]);

  // Delay non-blocking banner appearance slightly after initial paint
  useEffect(() => {
    if (consent !== null || dismissed) return;
    const timer = window.setTimeout(() => setReadyToShow(true), 1200);
    return () => window.clearTimeout(timer);
  }, [consent, dismissed]);

  const handleAccept = useCallback(() => {
    persistConsent(true);
    onConsentRef.current?.(true);
  }, []);

  const handleDecline = useCallback(() => {
    persistConsent(false);
    onConsentRef.current?.(false);
  }, []);

  const handleDismiss = useCallback(() => {
    try {
      localStorage.setItem(CONSENT_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('consent-change', { detail: { given: null } }));
  }, []);

  const isVisible = consent === null && !dismissed && readyToShow;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.aside
          role="region"
          aria-label="Adaptive personalization consent"
          initial={prefersReducedMotion ? { opacity: 0 } : { y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { y: 24, opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.25, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            'fixed bottom-20 left-4 right-4 z-40',
            'md:left-auto md:bottom-6 md:right-44 md:max-w-[310px]',
            className
          )}
        >
          <div className="relative bg-[#0c0d11]/95 backdrop-blur-xl border border-white/[0.08] rounded-xl p-3.5 shadow-[0_18px_60px_rgba(0,0,0,0.72)]">
            <button
              type="button"
              onClick={handleDismiss}
              className="absolute top-3 right-3 p-1 rounded text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary,#7FA6C9)] transition-colors"
              aria-label="Dismiss consent banner"
            >
              <X size={15} aria-hidden="true" />
            </button>

            <div className="flex items-start gap-3 mb-3 pr-6">
              <div
                className="p-2 rounded-lg border shrink-0"
                style={{
                  backgroundColor: 'var(--surface-tint, rgba(127, 166, 201, 0.06))',
                  borderColor: 'var(--border-accent, rgba(127, 166, 201, 0.24))',
                }}
              >
                <SlidersHorizontal
                  className="w-4 h-4"
                  style={{ color: 'var(--accent-primary, #7FA6C9)' }}
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-400">
                  Telemetry // Opt-in
                </p>
                <h3 className="font-medium text-zinc-100 text-sm mt-0.5">
                  Adaptive Experience
                </h3>
              </div>
            </div>

            <p className="text-zinc-400 text-xs leading-relaxed mb-3.5">
              Allow anonymous section and interaction tracking so the portfolio can adapt layout,
              WebGL topology, and highlights to your focus.
            </p>

            <div className="flex items-center gap-1.5 font-mono text-[10px] text-zinc-500 mb-3.5">
              <Shield size={12} aria-hidden="true" />
              <span>NO PII · LOCAL SESSION · OPT OUT ANYTIME</span>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleDecline}
                className={cn(
                  'flex-1 px-3 py-2 rounded-lg text-xs font-medium',
                  'bg-white/[0.04] border border-white/[0.08] text-zinc-300',
                  'hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary,#7FA6C9)] transition-colors'
                )}
              >
                No thanks
              </button>
              <button
                type="button"
                onClick={handleAccept}
                style={{ backgroundColor: 'var(--accent-primary, #7FA6C9)' }}
                className={cn(
                  'flex-1 px-3 py-2 rounded-lg text-xs font-medium text-[#07070a]',
                  'hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-opacity'
                )}
              >
                Personalize
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function useTrackingConsent(): boolean | null {
  return useSyncExternalStore(
    subscribeConsentStore,
    readConsentSnapshot,
    () => null
  );
}

export function useConsentManager() {
  const consent = useTrackingConsent();

  const grantConsent = useCallback(() => {
    persistConsent(true);
  }, []);

  const revokeConsent = useCallback(() => {
    persistConsent(false);
  }, []);

  return { consent, grantConsent, revokeConsent };
}
