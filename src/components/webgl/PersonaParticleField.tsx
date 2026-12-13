'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { PERSONA_CONFIGS, type WebGLGeometry } from '@/types/persona';
import type { PersonaParticleFieldProps } from '@/lib/contracts/components';
import { useExperienceStore, webglTelemetryRef } from '@/stores/experience-store';
import { playFoley } from '@/lib/audio/foley';
import {
  GEOMETRY_MODE_INDEX,
  HIGH_QUALITY_PARTICLE_COUNT,
  LOW_QUALITY_PARTICLE_COUNT,
  MORPH_DURATION_SECONDS,
  generateParticleRandomAttributes,
  getPersonaGeometryPositions,
  personaFieldFragmentShader,
  personaFieldVertexShader,
} from './shaders/personaField';

const INTERACTIVE_BLOCKLIST_SELECTOR =
  'a, button, input, textarea, select, [role="button"], [data-no-shockwave]';

export function PersonaParticleField({
  persona,
  geometry,
  quality,
  particleCount,
  accentColor,
  secondaryColor,
  interactive = true,
}: PersonaParticleFieldProps) {
  const effectiveStoreQuality = useExperienceStore((s) => s.effectiveQuality);
  const reducedMotion = useExperienceStore((s) => s.reducedMotion);

  const resolvedQuality = quality ?? effectiveStoreQuality;
  const isStaticMode = resolvedQuality === 'low' || reducedMotion;

  const resolvedCount = useMemo(() => {
    if (isStaticMode) return LOW_QUALITY_PARTICLE_COUNT;
    const requested = particleCount ?? HIGH_QUALITY_PARTICLE_COUNT;
    return Math.max(8000, Math.min(20000, requested));
  }, [isStaticMode, particleCount]);

  const targetGeometry: WebGLGeometry =
    geometry ?? PERSONA_CONFIGS[persona].webglGeometry;
  const personaTokens = PERSONA_CONFIGS[persona].tokens;
  const resolvedAccent = accentColor ?? personaTokens.accentPrimary;
  const resolvedSecondary = secondaryColor ?? personaTokens.accentSecondary;

  const { viewport, gl } = useThree();

  const pointsRef = useRef<THREE.Points>(null);
  const morphElapsedRef = useRef<number>(MORPH_DURATION_SECONDS);
  const activeGeometryRef = useRef<WebGLGeometry>(targetGeometry);
  const targetColorPrimaryRef = useRef(new THREE.Color(resolvedAccent));
  const targetColorSecondaryRef = useRef(new THREE.Color(resolvedSecondary));

  // FPS & telemetry sampling refs
  const avgDeltaRef = useRef(1 / 60);
  const lastTelemetrySyncRef = useRef(0);
  const lastReportedFpsRef = useRef(60);
  const lastReportedCountRef = useRef(0);

  // Build BufferGeometry + ShaderMaterial cleanly when particle count changes
  const { bufferGeometry, shaderMaterial } = useMemo(() => {
    const initialPositions = getPersonaGeometryPositions(activeGeometryRef.current, resolvedCount);
    const fromCopy = new Float32Array(initialPositions);
    const toCopy = new Float32Array(initialPositions);
    const randomAttr = generateParticleRandomAttributes(resolvedCount);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(toCopy, 3));
    geom.setAttribute('aPosFrom', new THREE.BufferAttribute(fromCopy, 3));
    geom.setAttribute('aPosTo', new THREE.BufferAttribute(toCopy, 3));
    geom.setAttribute('aRandom', new THREE.BufferAttribute(randomAttr, 4));
    geom.computeBoundingSphere();

    const mat = new THREE.ShaderMaterial({
      vertexShader: personaFieldVertexShader,
      fragmentShader: personaFieldFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorphProgress: { value: 1 },
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), 1.5) },
        uMotionScale: { value: 1 },
        uInteractive: { value: 0 },
        uPointerWorld: { value: new THREE.Vector3(0, 0, 0) },
        uShockwaveAge: { value: -1 },
        uShockwaveOrigin: { value: new THREE.Vector3(0, 0, 0) },
        uVoxelSnap: { value: 0 },
        uModeIndex: { value: GEOMETRY_MODE_INDEX[activeGeometryRef.current] },
        uAccentColor: { value: new THREE.Color(resolvedAccent) },
        uSecondaryColor: { value: new THREE.Color(resolvedSecondary) },
        uScrollProgress: { value: 0 },
      },
    });

    return { bufferGeometry: geom, shaderMaterial: mat };
    // Re-create only when particle bucket size changes; colors & geometries morph in-place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedCount, gl]);

  // Dispose GPU buffers cleanly
  useEffect(() => {
    return () => {
      bufferGeometry.dispose();
      shaderMaterial.dispose();
    };
  }, [bufferGeometry, shaderMaterial]);

  // Publish initial particleCount immediately to telemetry
  useEffect(() => {
    webglTelemetryRef.current.particleCount = resolvedCount;
    useExperienceStore.getState().updateTelemetry({ particleCount: resolvedCount });
    lastReportedCountRef.current = resolvedCount;
  }, [resolvedCount]);

  // Update color targets when persona/props change
  useEffect(() => {
    targetColorPrimaryRef.current.set(resolvedAccent);
    targetColorSecondaryRef.current.set(resolvedSecondary);
    if (reducedMotion) {
      shaderMaterial.uniforms.uAccentColor.value.copy(targetColorPrimaryRef.current);
      shaderMaterial.uniforms.uSecondaryColor.value.copy(targetColorSecondaryRef.current);
    }
  }, [resolvedAccent, resolvedSecondary, reducedMotion, shaderMaterial]);

  // Trigger smooth 700ms GPU morph whenever target geometry changes
  useEffect(() => {
    if (targetGeometry === activeGeometryRef.current) return;

    const fromAttr = bufferGeometry.getAttribute('aPosFrom') as THREE.BufferAttribute;
    const toAttr = bufferGeometry.getAttribute('aPosTo') as THREE.BufferAttribute;
    const fromArr = fromAttr.array as Float32Array;
    const toArr = toAttr.array as Float32Array;

    const currentProgress = Math.min(
      1,
      Math.max(0, shaderMaterial.uniforms.uMorphProgress.value as number)
    );
    const easedProgress = 1 - Math.pow(1 - currentProgress, 3);

    // Snapshot interpolated position into aPosFrom so mid-flight persona changes never pop
    for (let i = 0; i < fromArr.length; i++) {
      fromArr[i] = fromArr[i] + (toArr[i] - fromArr[i]) * easedProgress;
    }

    const nextPositions = getPersonaGeometryPositions(targetGeometry, resolvedCount);
    toArr.set(nextPositions);

    fromAttr.needsUpdate = true;
    toAttr.needsUpdate = true;
    activeGeometryRef.current = targetGeometry;
    shaderMaterial.uniforms.uModeIndex.value = GEOMETRY_MODE_INDEX[targetGeometry];

    if (reducedMotion) {
      morphElapsedRef.current = MORPH_DURATION_SECONDS;
      shaderMaterial.uniforms.uMorphProgress.value = 1;
    } else {
      morphElapsedRef.current = 0;
      shaderMaterial.uniforms.uMorphProgress.value = 0;
    }
  }, [targetGeometry, resolvedCount, bufferGeometry, shaderMaterial, reducedMotion]);

  // Click shockwaves for interactive playground / gamer mode
  useEffect(() => {
    const isPlayground = persona === 'gamer' || targetGeometry === 'playground';
    if (!interactive || reducedMotion || !isPlayground) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      if (target && target.closest(INTERACTIVE_BLOCKLIST_SELECTOR)) {
        return;
      }

      const width = Math.max(window.innerWidth, 1);
      const height = Math.max(window.innerHeight, 1);
      const x = (event.clientX / width) * 2 - 1;
      const y = -(event.clientY / height) * 2 + 1;

      useExperienceStore.getState().triggerShockwave({ x, y });
      playFoley('shockwave');
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [interactive, reducedMotion, persona, targetGeometry]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const telemetry = webglTelemetryRef.current;

    // 1. Advance 700ms morph progress
    if (morphElapsedRef.current < MORPH_DURATION_SECONDS) {
      morphElapsedRef.current = Math.min(
        MORPH_DURATION_SECONDS,
        morphElapsedRef.current + delta
      );
      shaderMaterial.uniforms.uMorphProgress.value =
        morphElapsedRef.current / MORPH_DURATION_SECONDS;
    }

    // 2. Smoothly blend persona accent & secondary colors
    const uniforms = shaderMaterial.uniforms;
    if (reducedMotion) {
      uniforms.uAccentColor.value.copy(targetColorPrimaryRef.current);
      uniforms.uSecondaryColor.value.copy(targetColorSecondaryRef.current);
    } else {
      const colorLambda = 6.5;
      (uniforms.uAccentColor.value as THREE.Color).lerp(
        targetColorPrimaryRef.current,
        1 - Math.exp(-colorLambda * delta)
      );
      (uniforms.uSecondaryColor.value as THREE.Color).lerp(
        targetColorSecondaryRef.current,
        1 - Math.exp(-colorLambda * delta)
      );
    }

    // 3. Time & motion scale (static in Low Quality or reducedMotion)
    const isCalm = targetGeometry === 'ambient';
    const motionScale = isStaticMode ? 0 : isCalm ? 0.25 : 1.0;
    uniforms.uMotionScale.value = motionScale;
    if (!isStaticMode) {
      uniforms.uTime.value = state.clock.elapsedTime;
    }

    uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), 1.5);
    uniforms.uScrollProgress.value = telemetry.scrollProgress;

    // 4. Interactive pointer vortex/attractor
    const isPlayground = persona === 'gamer' || targetGeometry === 'playground';
    const interactiveLevel =
      !interactive || isStaticMode || isCalm ? 0 : isPlayground ? 1.0 : 0.35;
    uniforms.uInteractive.value = interactiveLevel;

    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    (uniforms.uPointerWorld.value as THREE.Vector3).set(
      telemetry.pointerNDC.x * halfW,
      telemetry.pointerNDC.y * halfH,
      0
    );

    // 5. Shockwave propagation (supports both performance.now() and Date.now() stamps)
    if (telemetry.shockwaveAt > 0 && !isStaticMode) {
      const clockNow =
        telemetry.shockwaveAt > 1e12 ? Date.now() : performance.now();
      const ageSec = (clockNow - telemetry.shockwaveAt) * 0.001;
      uniforms.uShockwaveAge.value = ageSec >= 0 && ageSec < 2.2 ? ageSec : -1;
      (uniforms.uShockwaveOrigin.value as THREE.Vector3).set(
        telemetry.shockwaveOrigin.x * halfW,
        telemetry.shockwaveOrigin.y * halfH,
        0
      );
    } else {
      uniforms.uShockwaveAge.value = -1;
    }

    // 6. Voxel-snap grid quantization toggle
    const targetSnap = telemetry.voxelSnap ? 1 : 0;
    uniforms.uVoxelSnap.value = reducedMotion
      ? targetSnap
      : THREE.MathUtils.damp(
          uniforms.uVoxelSnap.value as number,
          targetSnap,
          12,
          delta
        );

    // 7. Gentle spatial parallax on group
    if (pointsRef.current) {
      const targetParallaxY = isStaticMode ? 0 : (telemetry.scrollProgress - 0.5) * 0.4;
      pointsRef.current.position.y = THREE.MathUtils.damp(
        pointsRef.current.position.y,
        targetParallaxY,
        5,
        delta
      );
    }

    // 8. Live activeFps & particleCount telemetry updates
    if (rawDelta > 0) {
      avgDeltaRef.current = avgDeltaRef.current * 0.9 + delta * 0.1;
      const fps = Math.round(
        THREE.MathUtils.clamp(1 / Math.max(avgDeltaRef.current, 0.001), 1, 120)
      );
      telemetry.activeFps = fps;
      telemetry.particleCount = resolvedCount;

      const now = performance.now();
      if (now - lastTelemetrySyncRef.current >= 500) {
        lastTelemetrySyncRef.current = now;
        if (
          Math.abs(fps - lastReportedFpsRef.current) >= 1 ||
          resolvedCount !== lastReportedCountRef.current
        ) {
          lastReportedFpsRef.current = fps;
          lastReportedCountRef.current = resolvedCount;
          useExperienceStore.getState().updateTelemetry({
            activeFps: fps,
            particleCount: resolvedCount,
          });
        }
      }
    }
  });

  return (
    <points
      ref={pointsRef}
      geometry={bufferGeometry}
      material={shaderMaterial}
      frustumCulled={false}
    />
  );
}
