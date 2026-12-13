'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor, View } from '@react-three/drei';
import { DEFAULT_PERSONA, PERSONA_CONFIGS } from '@/types/persona';
import type { SceneCanvasProps } from '@/lib/contracts/components';
import {
  useExperienceStore,
  writeHighFrequencyTelemetry,
} from '@/stores/experience-store';
import { cn } from '@/lib/utils';
import { PersonaParticleField } from './PersonaParticleField';

const emptySubscribe = () => () => {};

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { powerPreference: 'high-performance' }) ||
      canvas.getContext('experimental-webgl');

    if (!gl) return false;
    const ext = (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Keeps the root scene rendering whenever Drei `<View>` portals register
 * priority > 0 frame callbacks (which suppress R3F's automatic root render).
 */
function SceneRenderGuard() {
  useFrame((state) => {
    if (state.internal.priority > 0) {
      state.gl.setScissorTest(false);
      state.gl.setViewport(0, 0, state.size.width, state.size.height);
      state.gl.render(state.scene, state.camera);
    }
  }, 0);
  return null;
}

export function SceneCanvas({
  persona = DEFAULT_PERSONA,
  quality,
  enablePostProcessing = true,
  className,
  onReady,
  children,
}: SceneCanvasProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const pathname = usePathname();
  const isHomeRoute = pathname === '/';
  const [contextLost, setContextLost] = useState(false);

  const storeQuality = useExperienceStore((s) => s.effectiveQuality);
  const webglSupported = useExperienceStore((s) => s.webglSupported);
  const resolvedQuality = quality ?? storeQuality;
  const tokens = PERSONA_CONFIGS[persona].tokens;
  const eventSource =
    mounted && typeof document !== 'undefined' ? document.documentElement : undefined;

  useEffect(() => {
    const supported = detectWebGLSupport();
    useExperienceStore.getState().setWebglSupported(supported);

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    useExperienceStore.getState().setReducedMotion(mediaQuery.matches);

    const handleMotionChange = (event: MediaQueryListEvent) => {
      useExperienceStore.getState().setReducedMotion(event.matches);
    };
    mediaQuery.addEventListener('change', handleMotionChange);

    // High-frequency passive pointer tracking into mutable ref (zero React re-renders)
    const handlePointerMove = (event: PointerEvent) => {
      const width = Math.max(window.innerWidth, 1);
      const height = Math.max(window.innerHeight, 1);
      writeHighFrequencyTelemetry({
        pointerNDC: {
          x: (event.clientX / width) * 2 - 1,
          y: -(event.clientY / height) * 2 + 1,
        },
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      mediaQuery.removeEventListener('change', handleMotionChange);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  useEffect(() => {
    if (quality) {
      useExperienceStore.getState().setQuality(quality);
    }
  }, [quality]);

  if (!mounted || !webglSupported || contextLost) {
    return (
      <div
        aria-hidden="true"
        data-webgl-fallback="true"
        className={cn('pointer-events-none fixed inset-0 z-0', className)}
        style={{
          background: `radial-gradient(ellipse 65% 45% at 50% 18%, ${tokens.surfaceTint}, transparent 72%), radial-gradient(ellipse 50% 35% at 80% 75%, ${tokens.accentGlow}, transparent 70%)`,
        }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none fixed inset-0 z-0', className)}
    >
      <Canvas
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        camera={{ position: [0, 0, 7], fov: 45, near: 0.1, far: 100 }}
        eventSource={eventSource}
        onCreated={({ gl }) => {
          gl.toneMapping =
            enablePostProcessing && resolvedQuality === 'high'
              ? THREE.ACESFilmicToneMapping
              : THREE.NoToneMapping;
          gl.toneMappingExposure = 1.05;

          const canvasEl = gl.domElement;
          const handleContextLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
            useExperienceStore.getState().setWebglSupported(false);
          };
          canvasEl.addEventListener('webglcontextlost', handleContextLost, {
            once: true,
          });
          onReady?.();
        }}
      >
        <PerformanceMonitor
          bounds={() => [50, 60]}
          flipflops={2}
          onDecline={() => {
            if (useExperienceStore.getState().effectiveQuality !== 'low') {
              useExperienceStore.setState({ effectiveQuality: 'low' });
            }
          }}
          onFallback={() => {
            if (useExperienceStore.getState().effectiveQuality !== 'low') {
              useExperienceStore.setState({ effectiveQuality: 'low' });
            }
          }}
        />
        <SceneRenderGuard />
        {children ??
          (isHomeRoute ? (
            <PersonaParticleField persona={persona} quality={resolvedQuality} />
          ) : null)}
        <View.Port />
      </Canvas>
    </div>
  );
}
