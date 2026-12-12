import * as THREE from 'three';
import type { WebGLGeometry } from '@/types/persona';

export const HIGH_QUALITY_PARTICLE_COUNT = 16000;
export const LOW_QUALITY_PARTICLE_COUNT = 2000;
export const MORPH_DURATION_SECONDS = 0.7;

export const GEOMETRY_MODE_INDEX: Record<WebGLGeometry, number> = {
  ambient: 0,
  grid: 1,
  ribbon: 2,
  dag: 3,
  playground: 4,
  constellation: 5,
};

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateGridPositions(count: number, rand: () => number): Float32Array {
  const out = new Float32Array(count * 3);
  const cols = 9;
  const rows = 5;
  const layers = 4;
  const spacingX = 1.05;
  const spacingY = 1.05;
  const spacingZ = 1.15;

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const role = rand();

    const gx = Math.floor(rand() * cols) - Math.floor(cols / 2);
    const gy = Math.floor(rand() * rows) - Math.floor(rows / 2);
    const gz = Math.floor(rand() * layers) - Math.floor(layers / 2);

    const bx = gx * spacingX;
    const by = gy * spacingY;
    const bz = gz * spacingZ - 0.6;

    if (role < 0.28) {
      // Crisp lattice intersection clusters
      const jitter = 0.055;
      out[idx] = bx + (rand() - 0.5) * jitter;
      out[idx + 1] = by + (rand() - 0.5) * jitter;
      out[idx + 2] = bz + (rand() - 0.5) * jitter;
    } else if (role < 0.82) {
      // Structural beams along X, Y, or Z axes
      const axis = Math.floor(rand() * 3);
      const t = (rand() - 0.5) * 1.05;
      const micro = 0.018;
      out[idx] = bx + (axis === 0 ? t : (rand() - 0.5) * micro);
      out[idx + 1] = by + (axis === 1 ? t : (rand() - 0.5) * micro);
      out[idx + 2] = bz + (axis === 2 ? t : (rand() - 0.5) * micro);
    } else {
      // Architectural datum horizon lines
      const planeY = (Math.floor(rand() * 3) - 1) * 1.45;
      out[idx] = (rand() - 0.5) * 9.2;
      out[idx + 1] = planeY + (rand() - 0.5) * 0.03;
      out[idx + 2] = (rand() - 0.5) * 3.8 - 0.6;
    }
  }

  return out;
}

function generateDagPositions(count: number, rand: () => number): Float32Array {
  const out = new Float32Array(count * 3);

  // Build deterministic 5-tier DAG topology
  const tiers = [3, 5, 6, 5, 3];
  const nodes: Array<{ x: number; y: number; z: number; tier: number }> = [];

  for (let tier = 0; tier < tiers.length; tier++) {
    const n = tiers[tier];
    const x = -4.0 + tier * 2.0;
    for (let j = 0; j < n; j++) {
      const ySpread = n > 1 ? ((j / (n - 1)) - 0.5) * 3.8 : 0;
      const z = Math.sin(tier * 1.7 + j * 2.1) * 1.25 - 0.4;
      nodes.push({
        x: x + (rand() - 0.5) * 0.28,
        y: ySpread + (rand() - 0.5) * 0.25,
        z,
        tier,
      });
    }
  }

  // Directed edges between consecutive tiers (and skip connections)
  const edges: Array<[number, number]> = [];
  for (let a = 0; a < nodes.length; a++) {
    for (let b = 0; b < nodes.length; b++) {
      const tierDiff = nodes[b].tier - nodes[a].tier;
      if (tierDiff === 1 || (tierDiff === 2 && rand() < 0.18)) {
        const dy = Math.abs(nodes[b].y - nodes[a].y);
        if (dy < 1.85 || rand() < 0.22) {
          edges.push([a, b]);
        }
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    if (rand() < 0.34 || edges.length === 0) {
      // Hub node particle cluster
      const node = nodes[Math.floor(rand() * nodes.length)];
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = Math.pow(rand(), 0.6) * 0.22;
      out[idx] = node.x + r * Math.sin(phi) * Math.cos(theta);
      out[idx + 1] = node.y + r * Math.sin(phi) * Math.sin(theta);
      out[idx + 2] = node.z + r * Math.cos(phi);
    } else {
      // Directed Bezier stream connecting tier k -> tier k+1
      const [fromIdx, toIdx] = edges[Math.floor(rand() * edges.length)];
      const a = nodes[fromIdx];
      const b = nodes[toIdx];
      const t = rand();
      const inv = 1 - t;

      const cx1 = a.x + (b.x - a.x) * 0.45;
      const cy1 = a.y;
      const cz1 = a.z;

      const cx2 = a.x + (b.x - a.x) * 0.55;
      const cy2 = b.y;
      const cz2 = b.z;

      const x = inv * inv * inv * a.x + 3 * inv * inv * t * cx1 + 3 * inv * t * t * cx2 + t * t * t * b.x;
      const y = inv * inv * inv * a.y + 3 * inv * inv * t * cy1 + 3 * inv * t * t * cy2 + t * t * t * b.y;
      const z = inv * inv * inv * a.z + 3 * inv * inv * t * cz1 + 3 * inv * t * t * cz2 + t * t * t * b.z;

      const thickness = 0.032;
      out[idx] = x + (rand() - 0.5) * thickness;
      out[idx + 1] = y + (rand() - 0.5) * thickness;
      out[idx + 2] = z + (rand() - 0.5) * thickness;
    }
  }

  return out;
}

function generateRibbonPositions(count: number, rand: () => number): Float32Array {
  const out = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const strand = Math.floor(rand() * 3);
    const u = (rand() * 2 - 1) * Math.PI;
    const v = rand() * 2 - 1;
    const phase = strand * ((Math.PI * 2) / 3);

    const waveX = 3.9 * Math.sin(u + phase * 0.35);
    const waveY = 1.65 * Math.sin(2.0 * u + phase) * Math.cos(0.5 * u);
    const waveZ = 1.45 * Math.cos(u + phase * 0.5) - 0.5;

    const ribbonWidth = 0.58;
    const twist = u * 1.5 + phase;

    out[idx] = waveX + v * ribbonWidth * Math.cos(twist) * 0.55;
    out[idx + 1] = waveY + v * ribbonWidth * Math.sin(twist) + (rand() - 0.5) * 0.03;
    out[idx + 2] = waveZ + v * ribbonWidth * Math.cos(twist * 1.2) * 0.7;
  }

  return out;
}

function generatePlaygroundPositions(count: number, rand: () => number): Float32Array {
  const out = new Float32Array(count * 3);
  const p = 3;
  const q = 5;

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const role = rand();

    if (role < 0.7) {
      // Torus-knot energetic core
      const t = rand() * Math.PI * 2;
      const rMajor = 2.05 + 0.68 * Math.cos(q * t);
      const cx = rMajor * Math.cos(p * t);
      const cy = rMajor * Math.sin(p * t) * 0.78;
      const cz = 0.85 * Math.sin(q * t) - 0.4;

      const spread = Math.pow(rand(), 0.7) * 0.24;
      const a = rand() * Math.PI * 2;
      const b = rand() * Math.PI * 2;

      out[idx] = cx + spread * Math.cos(a) * Math.sin(b);
      out[idx + 1] = cy + spread * Math.sin(a) * Math.sin(b);
      out[idx + 2] = cz + spread * Math.cos(b);
    } else if (role < 0.9) {
      // Equatorial kinetic ring
      const angle = rand() * Math.PI * 2;
      const radius = 3.2 + (rand() - 0.5) * 0.45;
      out[idx] = Math.cos(angle) * radius;
      out[idx + 1] = (rand() - 0.5) * 0.25 + Math.sin(angle * 4) * 0.18;
      out[idx + 2] = Math.sin(angle) * radius * 0.65 - 0.5;
    } else {
      // Ambient interactive field particles
      out[idx] = (rand() - 0.5) * 8.4;
      out[idx + 1] = (rand() - 0.5) * 4.8;
      out[idx + 2] = (rand() - 0.5) * 3.0 - 0.4;
    }
  }

  return out;
}

function generateConstellationPositions(count: number, rand: () => number): Float32Array {
  const out = new Float32Array(count * 3);

  const starCount = 24;
  const stars: Array<{ x: number; y: number; z: number }> = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let s = 0; s < starCount; s++) {
    const t = s / (starCount - 1);
    const inclination = Math.acos(1 - 2 * t);
    const azimuth = goldenAngle * s;
    const radius = 1.6 + rand() * 2.3;
    stars.push({
      x: radius * Math.sin(inclination) * Math.cos(azimuth) * 1.45,
      y: radius * Math.cos(inclination) * 0.95,
      z: radius * Math.sin(inclination) * Math.sin(azimuth) * 0.85 - 0.6,
    });
  }

  const filaments: Array<[number, number]> = [];
  for (let a = 0; a < starCount; a++) {
    for (let b = a + 1; b < starCount; b++) {
      const dx = stars[a].x - stars[b].x;
      const dy = stars[a].y - stars[b].y;
      const dz = stars[a].z - stars[b].z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 2.65) {
        filaments.push([a, b]);
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const role = rand();

    if (role < 0.22) {
      // Anchor star clusters
      const star = stars[Math.floor(rand() * stars.length)];
      const r = Math.pow(rand(), 1.5) * 0.25;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      out[idx] = star.x + r * Math.sin(phi) * Math.cos(theta);
      out[idx + 1] = star.y + r * Math.sin(phi) * Math.sin(theta);
      out[idx + 2] = star.z + r * Math.cos(phi);
    } else if (role < 0.66 && filaments.length > 0) {
      // Stellar filament threads
      const [aIdx, bIdx] = filaments[Math.floor(rand() * filaments.length)];
      const a = stars[aIdx];
      const b = stars[bIdx];
      const t = rand();
      const arc = Math.sin(t * Math.PI) * 0.18;
      out[idx] = THREE.MathUtils.lerp(a.x, b.x, t) + (rand() - 0.5) * 0.08;
      out[idx + 1] = THREE.MathUtils.lerp(a.y, b.y, t) + arc + (rand() - 0.5) * 0.08;
      out[idx + 2] = THREE.MathUtils.lerp(a.z, b.z, t) + (rand() - 0.5) * 0.08;
    } else {
      // Deep constellation dust
      const angle = rand() * Math.PI * 2;
      const r = 1.0 + rand() * 4.2;
      out[idx] = Math.cos(angle) * r * 1.25;
      out[idx + 1] = (rand() - 0.5) * 4.4;
      out[idx + 2] = Math.sin(angle) * r * 0.65 - 1.1;
    }
  }

  return out;
}

function generateAmbientPositions(count: number, rand: () => number): Float32Array {
  const out = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const stratum = Math.floor(rand() * 3);
    const x = (rand() - 0.5) * 11.2;
    const z = (rand() - 0.5) * 4.4 - 1.0;

    // Gentle stratified topographical horizon
    const horizonBase = (stratum - 1) * 1.15;
    const ridge = Math.cos(x * 0.48 + stratum * 1.1) * 0.28 + Math.sin(z * 0.65) * 0.16;

    out[idx] = x;
    out[idx + 1] = horizonBase + ridge + (rand() - 0.5) * 0.18;
    out[idx + 2] = z;
  }

  return out;
}

const geometryCache = new Map<string, Float32Array>();

export function getPersonaGeometryPositions(
  geometry: WebGLGeometry,
  count: number
): Float32Array {
  const cacheKey = `${geometry}:${count}`;
  const cached = geometryCache.get(cacheKey);
  if (cached) return cached;

  const seedMap: Record<WebGLGeometry, number> = {
    ambient: 1013,
    grid: 2027,
    ribbon: 3037,
    dag: 4049,
    playground: 5059,
    constellation: 6067,
  };
  const rand = mulberry32(seedMap[geometry]);

  let buffer: Float32Array;
  switch (geometry) {
    case 'grid':
      buffer = generateGridPositions(count, rand);
      break;
    case 'dag':
      buffer = generateDagPositions(count, rand);
      break;
    case 'ribbon':
      buffer = generateRibbonPositions(count, rand);
      break;
    case 'playground':
      buffer = generatePlaygroundPositions(count, rand);
      break;
    case 'constellation':
      buffer = generateConstellationPositions(count, rand);
      break;
    case 'ambient':
    default:
      buffer = generateAmbientPositions(count, rand);
      break;
  }

  geometryCache.set(cacheKey, buffer);
  return buffer;
}

export function generateParticleRandomAttributes(count: number): Float32Array {
  const rand = mulberry32(9973);
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const idx = i * 4;
    out[idx] = rand(); // normalized seed
    out[idx + 1] = rand(); // secondary color weight
    out[idx + 2] = 0.55 + rand() * 0.9; // particle point size scalar
    out[idx + 3] = rand() * Math.PI * 2; // phase offset
  }
  return out;
}

export const personaFieldVertexShader = /* glsl */ `
  attribute vec3 aPosFrom;
  attribute vec3 aPosTo;
  attribute vec4 aRandom;

  uniform float uTime;
  uniform float uMorphProgress;
  uniform float uPixelRatio;
  uniform float uMotionScale;
  uniform float uInteractive;
  uniform vec3 uPointerWorld;
  uniform float uShockwaveAge;
  uniform vec3 uShockwaveOrigin;
  uniform float uVoxelSnap;
  uniform float uModeIndex;
  uniform float uScrollProgress;

  varying float vColorMix;
  varying float vAlpha;
  varying float vPhase;
  varying float vVoxelSnap;
  varying float vShock;
  varying float vModeIndex;

  void main() {
    float tMorph = clamp(uMorphProgress, 0.0, 1.0);
    float easedMorph = 1.0 - pow(1.0 - tMorph, 3.0);

    vec3 pos = mix(aPosFrom, aPosTo, easedMorph);

    // Subtle spatial transition arc during 700ms morph
    float morphArc = sin(easedMorph * 3.14159265);
    pos += vec3(
      cos(aRandom.w + easedMorph * 3.1),
      sin(aRandom.w * 1.4),
      sin(aRandom.w + easedMorph * 2.3)
    ) * (0.26 * morphArc * uMotionScale);

    // Mode-aware procedural displacement (frozen when uMotionScale == 0)
    float t = uTime * 0.45;
    vec3 curlMotion = vec3(
      sin(pos.y * 1.15 + t + aRandom.w) * cos(pos.z * 0.9 + t * 0.7),
      cos(pos.x * 1.05 - t * 0.8 + aRandom.w) * sin(pos.z * 1.1 + t * 0.5),
      sin(pos.x * 0.85 + pos.y * 0.95 + t * 0.6)
    );

    float isAmbient = 1.0 - step(0.5, uModeIndex);
    vec3 ambientMotion = vec3(
      sin(t * 0.35 + aRandom.w) * 0.16,
      cos(t * 0.25 + pos.x * 0.45) * 0.04,
      0.0
    );

    // Subtle DAG directional flow along X
    float isDag = step(2.5, uModeIndex) * (1.0 - step(3.5, uModeIndex));
    vec3 dagPulse = vec3(sin(uTime * 1.2 + pos.x * 1.1 + aRandom.w) * 0.06, 0.0, 0.0);

    vec3 activeMotion = mix(curlMotion * (0.12 + 0.07 * aRandom.z), ambientMotion, isAmbient);
    activeMotion += dagPulse * isDag;
    pos += activeMotion * uMotionScale;

    // Gentle scroll-linked vertical parallax
    pos.y += (uScrollProgress - 0.5) * 0.55 * uMotionScale;

    // Cursor vortex / attractor (full strength in gamer playground, subtle elsewhere)
    if (uInteractive > 0.01 && uMotionScale > 0.01) {
      vec2 toCursor = uPointerWorld.xy - pos.xy;
      float dist = length(toCursor);
      float radius = mix(1.9, 2.9, step(0.7, uInteractive));
      float influence = smoothstep(radius, 0.0, dist) * uInteractive;
      if (influence > 0.001) {
        vec2 dir = toCursor / max(dist, 0.0001);
        vec2 tangent = vec2(-dir.y, dir.x);
        float swirl = mix(0.24, 1.18, step(0.7, uInteractive));
        float attract = mix(-0.18, 0.45, step(0.7, uInteractive));
        pos.xy += (tangent * swirl + dir * attract) * influence;
        pos.z += sin(uTime * 2.6 + dist * 3.0) * 0.28 * influence;
      }
    }

    // Expanding shockwave impulse from click origin
    float shockGlow = 0.0;
    if (uShockwaveAge >= 0.0 && uShockwaveAge < 2.2 && uMotionScale > 0.01) {
      vec3 delta = pos - uShockwaveOrigin;
      float dist = length(delta);
      float waveRadius = uShockwaveAge * 6.8;
      float ring = exp(-pow((dist - waveRadius) * 1.45, 2.0));
      float decay = 1.0 - smoothstep(0.0, 2.2, uShockwaveAge);
      vec3 pushDir = normalize(delta + vec3(0.0001, 0.0001, 0.25));
      pos += pushDir * (ring * decay * 1.35);
      shockGlow = ring * decay;
    }

    // Voxel-snap grid quantization toggle
    if (uVoxelSnap > 0.01) {
      float voxelRes = 4.2;
      vec3 quantized = floor(pos * voxelRes + 0.5) / voxelRes;
      pos = mix(pos, quantized, clamp(uVoxelSnap, 0.0, 1.0));
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depthAtten = 1.0 / max(-mvPosition.z, 1.2);
    float baseSize = (11.5 + aRandom.z * 9.5 + shockGlow * 10.0) * mix(1.0, 0.85, isAmbient);
    gl_PointSize = clamp(baseSize * uPixelRatio * depthAtten, 1.2, 14.0);

    vColorMix = aRandom.y;
    vPhase = aRandom.w + pos.x * 0.35 + pos.y * 0.25;
    vAlpha = clamp((0.36 + aRandom.x * 0.42 + shockGlow * 0.5) * mix(1.0, 0.72, isAmbient), 0.15, 0.95);
    vVoxelSnap = uVoxelSnap;
    vShock = shockGlow;
    vModeIndex = uModeIndex;
  }
`;

export const personaFieldFragmentShader = /* glsl */ `
  uniform vec3 uAccentColor;
  uniform vec3 uSecondaryColor;
  uniform float uTime;

  varying float vColorMix;
  varying float vAlpha;
  varying float vPhase;
  varying float vVoxelSnap;
  varying float vShock;
  varying float vModeIndex;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);

    // Circular soft bokeh vs crisp quantized micro-voxel
    float circleDist = length(centered) * 2.0;
    float squareDist = max(abs(centered.x), abs(centered.y)) * 2.0;
    float shapeDist = mix(circleDist, squareDist, clamp(vVoxelSnap, 0.0, 1.0));

    if (shapeDist > 1.0) {
      discard;
    }

    float falloff = mix(
      pow(1.0 - shapeDist, 1.85),
      smoothstep(1.0, 0.68, shapeDist),
      clamp(vVoxelSnap, 0.0, 1.0)
    );

    vec3 baseColor = mix(uAccentColor, uSecondaryColor, vColorMix);

    // Subtle iridescent shimmer for Designer ribbon mode (modeIndex == 2)
    float isRibbon = step(1.5, vModeIndex) * (1.0 - step(2.5, vModeIndex));
    if (isRibbon > 0.5) {
      vec3 irid = 0.5 + 0.5 * cos(vPhase + uTime * 0.45 + vec3(0.0, 2.094, 4.188));
      baseColor = mix(baseColor, mix(baseColor, irid, 0.35), isRibbon);
    }

    // Highlight particles touched by shockwave ring
    vec3 finalColor = mix(baseColor, vec3(0.96, 0.98, 1.0), clamp(vShock * 0.75, 0.0, 0.75));
    float alpha = falloff * vAlpha;

    if (alpha < 0.01) {
      discard;
    }

    gl_FragColor = vec4(finalColor, alpha);
  }
`;
