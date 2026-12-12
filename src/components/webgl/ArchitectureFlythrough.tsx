'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PerspectiveCamera, View } from '@react-three/drei';
import { DEFAULT_PERSONA, PERSONA_CONFIGS } from '@/types/persona';
import type { ArchitectureDoc } from '@/lib/notion/architecture';
import type { ArchitectureFlythroughProps } from '@/lib/contracts/components';
import { useExperienceStore, webglTelemetryRef } from '@/stores/experience-store';
import { playFoley } from '@/lib/audio/foley';
import { cn } from '@/lib/utils';

const FALLBACK_DOCS: ArchitectureDoc[] = [
  {
    id: 'arch-edge',
    slug: 'edge-routing',
    title: 'Edge & Request Mesh',
    description: 'Zero-cold-start ingress & adaptive persona context',
    type: 'infrastructure',
    featured: true,
    techStack: ['Next.js', 'Edge'],
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'arch-ai',
    slug: 'ai-classifier',
    title: 'Persona Inference Engine',
    description: 'Vector clustering + LLM classification',
    type: 'system-design',
    featured: true,
    techStack: ['Groq', 'Embeddings'],
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'arch-data',
    slug: 'unified-cms',
    title: 'Unified CMS + Neon',
    description: 'Postgres overrides merged with Notion blocks',
    type: 'data-model',
    featured: true,
    techStack: ['Neon', 'Drizzle'],
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'arch-mcp',
    slug: 'mcp-transport',
    title: 'MCP Server & API',
    description: 'Tool-callable portfolio & revalidation mesh',
    type: 'api-design',
    featured: true,
    techStack: ['MCP', 'Zod'],
    createdAt: '',
    updatedAt: '',
  },
];

interface TopologyNode {
  doc: ArchitectureDoc;
  position: THREE.Vector3;
  index: number;
}

function buildTopologyNodes(docs: ArchitectureDoc[]): TopologyNode[] {
  return docs.map((doc, index) => {
    const x = Math.sin(index * 1.15) * 2.1;
    const y = Math.cos(index * 0.9) * 0.7;
    const z = -index * 3.4;
    return {
      doc,
      position: new THREE.Vector3(x, y, z),
      index,
    };
  });
}

interface FlythroughSceneProps {
  nodes: TopologyNode[];
  activeSlug?: string;
  accentColor: string;
  secondaryColor: string;
  reducedMotion: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

function FlythroughScene({
  nodes,
  activeSlug,
  accentColor,
  secondaryColor,
  reducedMotion,
  containerRef,
}: FlythroughSceneProps) {
  const cameraTRef = useRef(0);
  const lookAtVecRef = useRef(new THREE.Vector3());
  const camTargetPosRef = useRef(new THREE.Vector3());
  const [focusedIndex, setFocusedIndex] = useState(0);
  const focusedIndexRef = useRef(0);

  const { cameraCurve, splineGeometry, splineMaterial } = useMemo(() => {
    const camPoints =
      nodes.length >= 2
        ? nodes.map(
            (n) =>
              new THREE.Vector3(
                n.position.x * 0.55,
                n.position.y + 0.55,
                n.position.z + 3.0
              )
          )
        : [
            new THREE.Vector3(0, 0.55, 3.2),
            new THREE.Vector3(0.4, 0.55, -0.5),
          ];

    const camCurve = new THREE.CatmullRomCurve3(camPoints, false, 'catmullrom', 0.45);

    const nodePoints =
      nodes.length >= 2
        ? nodes.map((n) => n.position.clone())
        : [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -2)];
    const nodeCurve = new THREE.CatmullRomCurve3(nodePoints, false, 'catmullrom', 0.5);

    const tube = new THREE.TubeGeometry(nodeCurve, Math.max(nodes.length * 24, 32), 0.032, 8, false);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(secondaryColor),
      transparent: true,
      opacity: 0.48,
    });

    return {
      cameraCurve: camCurve,
      splineGeometry: tube,
      splineMaterial: mat,
    };
  }, [nodes, secondaryColor]);

  useEffect(() => {
    splineMaterial.color.set(secondaryColor);
  }, [secondaryColor, splineMaterial]);

  useEffect(() => {
    return () => {
      splineGeometry.dispose();
      splineMaterial.dispose();
    };
  }, [splineGeometry, splineMaterial]);

  const activeIndex = useMemo(() => {
    if (!activeSlug) return -1;
    return nodes.findIndex((n) => n.doc.slug === activeSlug);
  }, [nodes, activeSlug]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);

    let targetT = 0;
    if (activeIndex >= 0 && nodes.length > 1) {
      targetT = activeIndex / (nodes.length - 1);
    } else if (containerRef.current && typeof window !== 'undefined') {
      const rect = containerRef.current.getBoundingClientRect();
      const totalTravel = Math.max(window.innerHeight + rect.height, 1);
      const localProgress = (window.innerHeight - rect.top) / totalTravel;
      targetT = THREE.MathUtils.clamp(localProgress, 0, 1);
    } else {
      targetT = webglTelemetryRef.current.scrollProgress;
    }

    cameraTRef.current = reducedMotion
      ? targetT
      : THREE.MathUtils.damp(cameraTRef.current, targetT, 5.5, delta);

    const safeT = THREE.MathUtils.clamp(cameraTRef.current, 0.001, 0.999);
    const camPos = camTargetPosRef.current;
    const lookAtVec = lookAtVecRef.current;
    cameraCurve.getPointAt(safeT, camPos);

    if (!reducedMotion) {
      camPos.x += webglTelemetryRef.current.pointerNDC.x * 0.35;
      camPos.y += webglTelemetryRef.current.pointerNDC.y * 0.2;
    }

    state.camera.position.copy(camPos);

    if (activeIndex >= 0) {
      lookAtVec.copy(nodes[activeIndex].position);
    } else if (nodes.length > 1) {
      const approxIdx = safeT * (nodes.length - 1);
      const low = Math.floor(approxIdx);
      const high = Math.min(nodes.length - 1, low + 1);
      lookAtVec.lerpVectors(nodes[low].position, nodes[high].position, approxIdx - low);
    } else if (nodes.length === 1) {
      lookAtVec.copy(nodes[0].position);
    }

    state.camera.lookAt(lookAtVec);

    const nextFocused =
      activeIndex >= 0
        ? activeIndex
        : Math.round(safeT * Math.max(nodes.length - 1, 0));
    if (nextFocused !== focusedIndexRef.current) {
      focusedIndexRef.current = nextFocused;
      setFocusedIndex(nextFocused);
    }
  });

  const resolvedSelectedIdx = activeIndex >= 0 ? activeIndex : focusedIndex;

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0.6, 3.2]} fov={45} near={0.1} far={80} />
      <ambientLight intensity={0.7} />
      <pointLight position={[3, 4, 4]} intensity={1.8} color={accentColor} />

      <mesh geometry={splineGeometry} material={splineMaterial} />

      {nodes.map((node) => (
        <TopologyNodeMesh
          key={node.doc.id || node.doc.slug}
          node={node}
          isActive={node.index === resolvedSelectedIdx}
          accentColor={accentColor}
          secondaryColor={secondaryColor}
          reducedMotion={reducedMotion}
        />
      ))}
    </>
  );
}

interface TopologyNodeMeshProps {
  node: TopologyNode;
  isActive: boolean;
  accentColor: string;
  secondaryColor: string;
  reducedMotion: boolean;
}

function TopologyNodeMesh({
  node,
  isActive,
  accentColor,
  secondaryColor,
  reducedMotion,
}: TopologyNodeMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    if (groupRef.current) {
      const targetScale = isActive ? 1.28 : 0.92;
      const nextScale = THREE.MathUtils.damp(
        groupRef.current.scale.x,
        targetScale,
        8,
        delta
      );
      groupRef.current.scale.setScalar(nextScale);
      if (!reducedMotion) {
        groupRef.current.rotation.y += delta * (isActive ? 0.55 : 0.2);
      }
    }
    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.z -= delta * 0.45;
    }
  });

  const renderShapeGeometry = () => {
    switch (node.doc.type) {
      case 'infrastructure':
        return <boxGeometry args={[0.72, 0.72, 0.72]} />;
      case 'api-design':
        return <icosahedronGeometry args={[0.52, 0]} />;
      case 'data-model':
        return <cylinderGeometry args={[0.45, 0.45, 0.72, 6]} />;
      case 'methodology':
        return <torusGeometry args={[0.42, 0.14, 12, 24]} />;
      case 'system-design':
      default:
        return <octahedronGeometry args={[0.56, 0]} />;
    }
  };

  return (
    <group ref={groupRef} position={node.position}>
      <mesh>
        {renderShapeGeometry()}
        <meshStandardMaterial
          color={isActive ? secondaryColor : accentColor}
          wireframe
          transparent
          opacity={isActive ? 0.95 : 0.55}
        />
      </mesh>

      <mesh scale={0.42}>
        <octahedronGeometry args={[0.5, 0]} />
        <meshBasicMaterial
          color={isActive ? '#f4f4f5' : accentColor}
          transparent
          opacity={isActive ? 0.9 : 0.45}
        />
      </mesh>

      {isActive && (
        <mesh ref={ringRef} rotation={[Math.PI * 0.38, 0, 0]}>
          <torusGeometry args={[0.92, 0.018, 8, 48]} />
          <meshBasicMaterial color={secondaryColor} transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
}

export function ArchitectureFlythrough({
  docs,
  activeSlug,
  persona = DEFAULT_PERSONA,
  accentColor,
  onSelectDoc,
  className,
}: ArchitectureFlythroughProps) {
  const effectiveQuality = useExperienceStore((s) => s.effectiveQuality);
  const reducedMotion = useExperienceStore((s) => s.reducedMotion);
  const webglSupported = useExperienceStore((s) => s.webglSupported);

  const containerRef = useRef<HTMLDivElement>(null);

  const resolvedDocs = docs && docs.length > 0 ? docs : FALLBACK_DOCS;
  const tokens = PERSONA_CONFIGS[persona].tokens;
  const resolvedAccent = accentColor ?? tokens.accentPrimary;
  const resolvedSecondary = tokens.accentSecondary;

  const nodes = useMemo(() => buildTopologyNodes(resolvedDocs), [resolvedDocs]);
  const useWebGL = webglSupported && effectiveQuality === 'high';

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-950/70',
        className
      )}
    >
      {useWebGL ? (
        <View className="h-72 w-full md:h-80">
          <FlythroughScene
            nodes={nodes}
            activeSlug={activeSlug}
            accentColor={resolvedAccent}
            secondaryColor={resolvedSecondary}
            reducedMotion={reducedMotion}
            containerRef={containerRef}
          />
        </View>
      ) : (
        /* Low-quality / reduced-WebGL 2D SVG topology fallback */
        <div className="relative flex h-64 w-full items-center justify-center px-6 md:h-72">
          <svg
            aria-hidden="true"
            viewBox="0 0 640 180"
            className="h-full w-full max-w-2xl"
          >
            <path
              d={nodes
                .map((_, idx) => {
                  const x =
                    nodes.length > 1
                      ? 60 + (idx / (nodes.length - 1)) * 520
                      : 320;
                  const y = 90 + Math.sin(idx * 1.4) * 32;
                  return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                })
                .join(' ')}
              fill="none"
              stroke={resolvedAccent}
              strokeOpacity="0.35"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            {nodes.map((node, idx) => {
              const x =
                nodes.length > 1
                  ? 60 + (idx / (nodes.length - 1)) * 520
                  : 320;
              const y = 90 + Math.sin(idx * 1.4) * 32;
              const isSelected = activeSlug
                ? node.doc.slug === activeSlug
                : idx === 0;
              return (
                <g key={node.doc.id || node.doc.slug}>
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 14 : 9}
                    fill={isSelected ? resolvedAccent : 'rgba(24,24,27,0.9)'}
                    stroke={resolvedSecondary}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Interactive topology node selector bar */}
      <div className="relative z-10 flex flex-wrap items-center gap-2 border-t border-zinc-800/70 bg-zinc-950/85 px-4 py-3 backdrop-blur-sm">
        {resolvedDocs.map((doc, idx) => {
          const isSelected = activeSlug ? doc.slug === activeSlug : idx === 0;
          return (
            <button
              key={doc.id || doc.slug}
              type="button"
              onClick={() => {
                playFoley('click');
                onSelectDoc?.(doc.slug);
              }}
              onMouseEnter={() => playFoley('hover')}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                isSelected
                  ? 'bg-zinc-800 text-zinc-100 ring-1 ring-zinc-600'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              )}
              style={
                isSelected
                  ? {
                      borderColor: resolvedAccent,
                      boxShadow: `0 0 12px ${resolvedAccent}33`,
                    }
                  : undefined
              }
            >
              {doc.title}
            </button>
          );
        })}
      </div>
    </div>
  );
}
