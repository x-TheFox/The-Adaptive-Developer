'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, View } from '@react-three/drei';
import type { ProjectPlaneViewProps } from '@/lib/contracts/components';
import { useExperienceStore, webglTelemetryRef } from '@/stores/experience-store';
import { playFoley } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

const planeVertexShader = /* glsl */ `
  uniform float uVelocity;
  uniform float uHover;
  uniform float uHoverTime;
  uniform vec2 uPointerUV;

  varying vec2 vUv;
  varying float vDisplacement;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Scroll-velocity damped curvature along vertical and horizontal axes
    float vel = clamp(uVelocity, -24.0, 24.0);
    float curve = sin(uv.y * 3.14159265) * vel * 0.008;
    float tilt = sin(uv.x * 3.14159265) * vel * 0.002;

    // Radial pointer hover ripple
    float dist = distance(uv, uPointerUV);
    float ripple = sin(dist * 24.0 - uHoverTime * 5.2) * exp(-dist * 5.0) * uHover * 0.045;

    pos.z += curve + ripple;
    pos.y -= tilt;

    vDisplacement = curve + ripple;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const planeFragmentShader = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uHasTexture;
  uniform float uVelocity;
  uniform float uHover;
  uniform vec2 uPointerUV;
  uniform float uActive;
  uniform vec3 uAccentColor;

  varying vec2 vUv;
  varying float vDisplacement;

  void main() {
    vec2 uv = vUv;
    float aberration = abs(clamp(uVelocity, -24.0, 24.0)) * 0.0014 + uHover * 0.0032;
    vec2 dir = normalize(uv - uPointerUV + vec2(0.0001));

    vec3 color;
    if (uHasTexture > 0.5) {
      vec2 uvR = clamp(uv + dir * aberration, vec2(0.002), vec2(0.998));
      vec2 uvG = clamp(uv, vec2(0.002), vec2(0.998));
      vec2 uvB = clamp(uv - dir * aberration, vec2(0.002), vec2(0.998));

      float r = texture2D(uTexture, uvR).r;
      float g = texture2D(uTexture, uvG).g;
      float b = texture2D(uTexture, uvB).b;
      color = vec3(r, g, b);
    } else {
      // Procedural editorial surface when cover image is absent
      float diag = uv.x * 0.55 + uv.y * 0.45;
      vec3 obsidianBase = vec3(0.055, 0.06, 0.075);
      vec3 surfaceShift = mix(obsidianBase, uAccentColor * 0.28, diag * 0.65);
      float gridX = smoothstep(0.96, 1.0, cos(uv.x * 31.4159));
      float gridY = smoothstep(0.96, 1.0, cos(uv.y * 21.9911));
      float grid = max(gridX, gridY) * 0.14;
      color = surfaceShift + uAccentColor * grid;
    }

    // Subtle pointer sheen & active rim highlight
    float hoverDist = distance(uv, uPointerUV);
    float sheen = exp(-hoverDist * 3.8) * uHover * 0.16;
    float edge = smoothstep(0.42, 0.5, max(abs(uv.x - 0.5), abs(uv.y - 0.5)));
    float activeGlow = edge * uActive * 0.35;

    color += uAccentColor * (sheen + activeGlow + max(vDisplacement, 0.0) * 0.35);

    gl_FragColor = vec4(color, 1.0);
  }
`;

function subscribeCoarsePointer(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(pointer: coarse)');
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

function getCoarsePointerSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: coarse)').matches;
}

interface HoverState {
  hovered: boolean;
  uvX: number;
  uvY: number;
}

interface ProjectPlaneMeshProps {
  imageUrl?: string;
  accentColor: string;
  active: boolean;
  externalHovered: boolean;
  hoverRef: React.RefObject<HoverState>;
  onTextureReadyChange: (ready: boolean) => void;
}

function ProjectPlaneMesh({
  imageUrl,
  accentColor,
  active,
  externalHovered,
  hoverRef,
  onTextureReadyChange,
}: ProjectPlaneMeshProps) {
  const { viewport } = useThree();
  const hoverElapsedRef = useRef(0);
  const loadedTextureRef = useRef<THREE.Texture | null>(null);
  const pointerTargetRef = useRef(new THREE.Vector2(0.5, 0.5));

  const fallbackTexture = useMemo(() => {
    const data = new Uint8Array([16, 18, 22, 255]);
    const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }, []);

  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1, 24, 24), []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: planeVertexShader,
        fragmentShader: planeFragmentShader,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uTexture: { value: fallbackTexture },
          uHasTexture: { value: 0 },
          uVelocity: { value: 0 },
          uHover: { value: 0 },
          uHoverTime: { value: 0 },
          uPointerUV: { value: new THREE.Vector2(0.5, 0.5) },
          uActive: { value: active ? 1 : 0 },
          uAccentColor: { value: new THREE.Color(accentColor) },
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fallbackTexture]
  );

  useEffect(() => {
    material.uniforms.uAccentColor.value.set(accentColor);
    material.uniforms.uActive.value = active ? 1 : 0;
  }, [accentColor, active, material]);

  useEffect(() => {
    let cancelled = false;

    if (!imageUrl) {
      material.uniforms.uTexture.value = fallbackTexture;
      material.uniforms.uHasTexture.value = 0;
      onTextureReadyChange(true);
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    loader.load(
      imageUrl,
      (texture) => {
        if (cancelled) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        if (loadedTextureRef.current) {
          loadedTextureRef.current.dispose();
        }
        loadedTextureRef.current = texture;
        material.uniforms.uTexture.value = texture;
        material.uniforms.uHasTexture.value = 1;
        onTextureReadyChange(true);
      },
      undefined,
      () => {
        if (!cancelled) {
          // CORS or network error: let native image stay visible underneath
          material.uniforms.uHasTexture.value = 0;
          onTextureReadyChange(false);
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [imageUrl, fallbackTexture, material, onTextureReadyChange]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
      fallbackTexture.dispose();
      if (loadedTextureRef.current) {
        loadedTextureRef.current.dispose();
        loadedTextureRef.current = null;
      }
    };
  }, [geometry, material, fallbackTexture]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const uniforms = material.uniforms;
    const rawVelocity = webglTelemetryRef.current.scrollVelocity;

    uniforms.uVelocity.value = THREE.MathUtils.damp(
      uniforms.uVelocity.value as number,
      THREE.MathUtils.clamp(rawVelocity, -24, 24),
      7.5,
      delta
    );

    const hoverState = hoverRef.current;
    const isHoverActive = externalHovered || Boolean(hoverState?.hovered);
    const targetHover = isHoverActive ? 1 : 0;

    uniforms.uHover.value = THREE.MathUtils.damp(
      uniforms.uHover.value as number,
      targetHover,
      9,
      delta
    );

    if (isHoverActive || (uniforms.uHover.value as number) > 0.01) {
      hoverElapsedRef.current += delta;
      uniforms.uHoverTime.value = hoverElapsedRef.current;
    }

    if (hoverState) {
      pointerTargetRef.current.set(hoverState.uvX, hoverState.uvY);
      (uniforms.uPointerUV.value as THREE.Vector2).lerp(
        pointerTargetRef.current,
        1 - Math.exp(-14 * delta)
      );
    }
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      scale={[Math.max(viewport.width, 0.1), Math.max(viewport.height, 0.1), 1]}
    />
  );
}

export function ProjectPlaneView({
  project,
  imageUrl,
  title,
  slug,
  active = false,
  isHovered = false,
  accentColor = '#7FA6C9',
  className,
  onClick,
}: ProjectPlaneViewProps) {
  const effectiveQuality = useExperienceStore((s) => s.effectiveQuality);
  const reducedMotion = useExperienceStore((s) => s.reducedMotion);
  const webglSupported = useExperienceStore((s) => s.webglSupported);

  const isCoarsePointer = useSyncExternalStore(
    subscribeCoarsePointer,
    getCoarsePointerSnapshot,
    () => false
  );
  const [localHover, setLocalHover] = useState(false);
  const [webglReady, setWebglReady] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<HoverState>({
    hovered: false,
    uvX: 0.5,
    uvY: 0.5,
  });

  const resolvedImageUrl = imageUrl ?? project?.coverImage;
  const resolvedTitle = title ?? project?.title ?? 'Project preview';
  const resolvedSlug = slug ?? project?.slug;

  const isDisabled =
    isCoarsePointer ||
    effectiveQuality === 'low' ||
    reducedMotion ||
    !webglSupported;

  const showWebGLPlane = !isDisabled && (webglReady || !resolvedImageUrl);
  const activeHover = isHovered || localHover;

  const updatePointerUV = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    hoverRef.current.uvX = THREE.MathUtils.clamp((clientX - rect.left) / rect.width, 0, 1);
    hoverRef.current.uvY = THREE.MathUtils.clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
  };

  return (
    <div
      ref={containerRef}
      data-project-slug={resolvedSlug}
      data-webgl-disabled={isDisabled ? 'true' : 'false'}
      onClick={onClick}
      onPointerEnter={(e) => {
        hoverRef.current.hovered = true;
        setLocalHover(true);
        updatePointerUV(e.clientX, e.clientY);
        if (!isCoarsePointer) {
          playFoley('hover');
        }
      }}
      onPointerMove={(e) => {
        if (isDisabled) return;
        updatePointerUV(e.clientX, e.clientY);
      }}
      onPointerLeave={() => {
        hoverRef.current.hovered = false;
        setLocalHover(false);
      }}
      className={cn(
        'relative overflow-hidden bg-zinc-950/80 select-none',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {/* DOM image / editorial surface fallback (also covers CORS-blocked external images) */}
      {resolvedImageUrl ? (
        <Image
          src={resolvedImageUrl}
          alt={resolvedTitle}
          fill
          unoptimized
          sizes="(max-width: 768px) 100vw, 33vw"
          className={cn(
            'object-cover transition-[opacity,transform] duration-300',
            showWebGLPlane ? 'opacity-0' : 'opacity-100',
            activeHover && !reducedMotion && !showWebGLPlane && 'scale-[1.02]'
          )}
        />
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            'h-full w-full transition-opacity duration-300',
            showWebGLPlane ? 'opacity-0' : 'opacity-100'
          )}
          style={{
            background: `radial-gradient(circle at 30% 25%, ${accentColor}26, rgba(10, 12, 16, 0.96) 72%)`,
          }}
        />
      )}

      {/* Shared-Canvas Drei <View> shader plane */}
      {!isDisabled && (
        <View
          className={cn(
            'pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-300',
            showWebGLPlane ? 'opacity-100' : 'opacity-0'
          )}
        >
          <PerspectiveCamera makeDefault position={[0, 0, 5]} fov={45} />
          <ProjectPlaneMesh
            imageUrl={resolvedImageUrl}
            accentColor={accentColor}
            active={active}
            externalHovered={isHovered}
            hoverRef={hoverRef}
            onTextureReadyChange={setWebglReady}
          />
        </View>
      )}
    </div>
  );
}
