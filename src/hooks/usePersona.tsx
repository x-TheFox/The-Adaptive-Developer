'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_PERSONA,
  PERSONA_CONFIGS,
  PERSONA_TYPES,
  type PersonaClassification,
  type PersonaType,
} from '@/types/persona';
import { generateFingerprint } from '@/lib/utils';
import { useExperienceStore } from '@/stores/experience-store';

const SESSION_ID_KEY = 'portfolio_session_id';
const CACHED_PERSONA_KEY = 'portfolio_persona';
const MANUAL_PERSONA_KEY = 'portfolio_manual_persona';
const DEV_FORCED_PERSONA_KEY = 'dev_forced_persona';
const CONSENT_KEY = 'portfolio_tracking_consent';

function isPersonaType(value: string | null | undefined): value is PersonaType {
  return Boolean(value && (PERSONA_TYPES as readonly string[]).includes(value));
}

function getStorage(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    const storage = kind === 'local' ? window.localStorage : window.sessionStorage;
    if (!storage || typeof storage.getItem !== 'function') return null;
    return storage;
  } catch {
    return null;
  }
}

function readStorage(kind: 'local' | 'session', key: string): string | null {
  try {
    return getStorage(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(kind: 'local' | 'session', key: string, value: string): void {
  try {
    getStorage(kind)?.setItem(key, value);
  } catch {
    // Ignore storage write errors in restricted contexts
  }
}

function removeStorage(kind: 'local' | 'session', key: string): void {
  try {
    getStorage(kind)?.removeItem(key);
  } catch {
    // Ignore storage remove errors in restricted contexts
  }
}

function syncPersonaToDom(persona: PersonaType): void {
  if (typeof document === 'undefined') return;
  const config = PERSONA_CONFIGS[persona];
  const root = document.documentElement;
  root.setAttribute('data-persona', persona);
  root.setAttribute('data-scroll-physics', config.scrollPhysics);
  root.style.setProperty('--accent-primary', config.tokens.accentPrimary);
  root.style.setProperty('--accent-secondary', config.tokens.accentSecondary);
  root.style.setProperty('--accent-glow', config.tokens.accentGlow);
  root.style.setProperty('--surface-tint', config.tokens.surfaceTint);
  root.style.setProperty('--border-accent', config.tokens.borderAccent);

  // Reset gamer-specific voxel snap if switching away from gamer mode
  const store = useExperienceStore.getState();
  if (persona !== 'gamer' && store.telemetry.voxelSnap) {
    store.setVoxelSnap(false);
  }
}

function syncPersonaToUrl(persona: PersonaType | 'auto'): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    const currentParam = url.searchParams.get('persona');
    if (persona === 'auto') {
      if (currentParam === null) return;
      url.searchParams.delete('persona');
    } else {
      if (currentParam === persona) return;
      url.searchParams.set('persona', persona);
    }
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  } catch {
    // Ignore history API issues in restricted environments
  }
}

export interface PersonaContextValue {
  persona: PersonaType;
  confidence: number;
  classification: PersonaClassification | null;
  isLoading: boolean;
  isAdapting: boolean;
  sessionId: string | null;
  manualPersona: PersonaType | 'auto';
  isLocked: boolean;
  setManualPersona: (persona: PersonaType | 'auto') => void;
  refreshPersona: () => Promise<void>;
  // Dev tools
  forcePersona: (persona: PersonaType | null) => void;
  forcedPersona: PersonaType | null;
}

const PersonaContext = createContext<PersonaContextValue>({
  persona: DEFAULT_PERSONA,
  confidence: 0,
  classification: null,
  isLoading: false,
  isAdapting: false,
  sessionId: null,
  manualPersona: 'auto',
  isLocked: false,
  setManualPersona: () => {},
  refreshPersona: async () => {},
  forcePersona: () => {},
  forcedPersona: null,
});

export function usePersona() {
  return useContext(PersonaContext);
}

interface PersonaProviderProps {
  children: ReactNode;
}

export function PersonaProvider({ children }: PersonaProviderProps) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [classification, setClassification] = useState<PersonaClassification | null>(null);
  const [isAdapting, setIsAdapting] = useState(false);
  const [manualPersona, setManualPersonaState] = useState<PersonaType | 'auto'>('auto');
  const [forcedPersona, setForcedPersona] = useState<PersonaType | null>(null);
  const [consentGiven, setConsentGiven] = useState<boolean>(false);

  const lastClassifiedAtRef = useRef(0);
  const classificationRef = useRef<PersonaClassification | null>(null);
  const manualPersonaRef = useRef<PersonaType | 'auto'>('auto');
  const forcedPersonaRef = useRef<PersonaType | null>(null);
  const isInitializedRef = useRef(false);

  useEffect(() => {
    classificationRef.current = classification;
  }, [classification]);

  useEffect(() => {
    manualPersonaRef.current = manualPersona;
  }, [manualPersona]);

  useEffect(() => {
    forcedPersonaRef.current = forcedPersona;
  }, [forcedPersona]);

  // Initialize URL ?persona=, sessionStorage lock, consent, and cached AI classification on mount
  useEffect(() => {
    if (isInitializedRef.current) return;
    isInitializedRef.current = true;

    let existingSessionId = readStorage('local', SESSION_ID_KEY);
    if (!existingSessionId) {
      const fingerprint = generateFingerprint();
      existingSessionId = fingerprint !== 'server' ? `fp_${fingerprint}` : 'session_anon';
      writeStorage('local', SESSION_ID_KEY, existingSessionId);
    }
    setSessionId(existingSessionId);

    // Read tracking consent
    setConsentGiven(readStorage('local', CONSENT_KEY) === 'true');

    // Read cached classification (used when unlocked & consented)
    const cached = readStorage('local', CACHED_PERSONA_KEY);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as PersonaClassification;
        if (isPersonaType(parsed?.persona)) {
          setClassification(parsed);
          classificationRef.current = parsed;
        }
      } catch {
        // Ignore invalid cache
      }
    }

    // Resolve URL ?persona= or sessionStorage lock
    const params = new URLSearchParams(window.location.search);
    const urlPersona = params.get('persona');
    if (isPersonaType(urlPersona)) {
      setManualPersonaState(urlPersona);
      manualPersonaRef.current = urlPersona;
      writeStorage('session', MANUAL_PERSONA_KEY, urlPersona);
    } else if (urlPersona === 'auto') {
      setManualPersonaState('auto');
      manualPersonaRef.current = 'auto';
      removeStorage('session', MANUAL_PERSONA_KEY);
      syncPersonaToUrl('auto');
    } else {
      const storedManual = readStorage('session', MANUAL_PERSONA_KEY);
      if (isPersonaType(storedManual)) {
        setManualPersonaState(storedManual);
        manualPersonaRef.current = storedManual;
        syncPersonaToUrl(storedManual);
      }
    }

    if (process.env.NODE_ENV === 'development') {
      const storedForced = readStorage('session', DEV_FORCED_PERSONA_KEY);
      if (isPersonaType(storedForced)) {
        setForcedPersona(storedForced);
        forcedPersonaRef.current = storedForced;
      }
    }
  }, []);

  // Listen to tracking consent changes from ConsentBanner
  useEffect(() => {
    const handleConsentChange = (event: Event) => {
      const custom = event as CustomEvent<{ given: boolean }>;
      setConsentGiven(Boolean(custom.detail?.given));
    };

    window.addEventListener('consent-change', handleConsentChange);
    return () => window.removeEventListener('consent-change', handleConsentChange);
  }, []);

  // Keep ?persona= synced on browser Back/Forward
  useEffect(() => {
    const handlePopState = () => {
      const urlPersona = new URLSearchParams(window.location.search).get('persona');
      if (isPersonaType(urlPersona)) {
        setManualPersonaState(urlPersona);
        manualPersonaRef.current = urlPersona;
        writeStorage('session', MANUAL_PERSONA_KEY, urlPersona);
      } else {
        setManualPersonaState('auto');
        manualPersonaRef.current = 'auto';
        removeStorage('session', MANUAL_PERSONA_KEY);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const setManualPersona = useCallback((next: PersonaType | 'auto') => {
    setManualPersonaState(next);
    manualPersonaRef.current = next;

    if (next === 'auto') {
      removeStorage('session', MANUAL_PERSONA_KEY);
      syncPersonaToUrl('auto');
    } else {
      writeStorage('session', MANUAL_PERSONA_KEY, next);
      syncPersonaToUrl(next);
    }
  }, []);

  const forcePersona = useCallback((next: PersonaType | null) => {
    if (process.env.NODE_ENV !== 'development') return;
    setForcedPersona(next);
    forcedPersonaRef.current = next;
    if (next) {
      writeStorage('session', DEV_FORCED_PERSONA_KEY, next);
    } else {
      removeStorage('session', DEV_FORCED_PERSONA_KEY);
    }
  }, []);

  const runClassification = useCallback(
    async (forceRun = false) => {
      if (!sessionId) return;
      if (!forceRun && (!consentGiven || manualPersonaRef.current !== 'auto' || forcedPersonaRef.current)) {
        return;
      }

      const now = Date.now();
      if (!forceRun && now - lastClassifiedAtRef.current < 30000 && classificationRef.current) {
        return;
      }

      try {
        setIsAdapting(true);
        const response = await fetch('/api/persona/classify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, useAI: true }),
        });

        if (response.ok) {
          const data = (await response.json()) as {
            success?: boolean;
            classification?: PersonaClassification;
          };
          if (data.success && data.classification && isPersonaType(data.classification.persona)) {
            const current = classificationRef.current;
            if (
              !current ||
              data.classification.persona !== current.persona ||
              data.classification.confidence > current.confidence
            ) {
              setClassification(data.classification);
              classificationRef.current = data.classification;
            }
          }
        }
        lastClassifiedAtRef.current = now;
      } catch (error) {
        console.error('Failed to classify persona:', error);
      } finally {
        setTimeout(() => setIsAdapting(false), 400);
      }
    },
    [sessionId, consentGiven]
  );

  const refreshPersona = useCallback(async () => {
    await runClassification(true);
  }, [runClassification]);

  // Background AI classification ONLY runs when unlocked ('auto') and consent given
  useEffect(() => {
    if (!sessionId || !consentGiven || manualPersona !== 'auto' || forcedPersona) {
      return;
    }

    const timer = setTimeout(() => {
      void runClassification(false);
    }, 5000);

    const interval = setInterval(() => {
      void runClassification(false);
    }, 120000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [sessionId, consentGiven, manualPersona, forcedPersona, runClassification]);

  useEffect(() => {
    if (classification) {
      writeStorage('local', CACHED_PERSONA_KEY, JSON.stringify(classification));
    }
  }, [classification]);

  const activePersona: PersonaType =
    forcedPersona ??
    (manualPersona !== 'auto'
      ? manualPersona
      : consentGiven && classification?.persona
        ? classification.persona
        : DEFAULT_PERSONA);

  // Sync <html data-persona="...">, CSS variables, and ExperienceStore
  useEffect(() => {
    syncPersonaToDom(activePersona);
  }, [activePersona]);

  const activeConfidence =
    forcedPersona || manualPersona !== 'auto'
      ? 1
      : consentGiven
        ? (classification?.confidence ?? 0)
        : 0;

  const activeClassification: PersonaClassification | null = forcedPersona
    ? { persona: forcedPersona, confidence: 1, mood: 'focused' }
    : manualPersona !== 'auto'
      ? { persona: manualPersona, confidence: 1, mood: 'focused' }
      : consentGiven
        ? classification
        : null;

  const value: PersonaContextValue = {
    persona: activePersona,
    confidence: activeConfidence,
    classification: activeClassification,
    isLoading: false,
    isAdapting,
    sessionId,
    manualPersona,
    isLocked: manualPersona !== 'auto' || forcedPersona !== null,
    setManualPersona,
    refreshPersona,
    forcePersona,
    forcedPersona,
  };

  return <PersonaContext.Provider value={value}>{children}</PersonaContext.Provider>;
}
