import { describe, it, expect } from 'vitest';
import { PERSONA_CONFIGS, PERSONA_TYPES, type WebGLGeometry } from '@/types/persona';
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

describe('personaField geometries & shaders', () => {
  it('supports all 6 persona WebGL geometries with expected buffer lengths', () => {
    const geometries = PERSONA_TYPES.map((p) => PERSONA_CONFIGS[p].webglGeometry);
    const unique = new Set<WebGLGeometry>(geometries);
    expect(unique.size).toBe(6);

    for (const geom of unique) {
      const high = getPersonaGeometryPositions(geom, HIGH_QUALITY_PARTICLE_COUNT);
      const low = getPersonaGeometryPositions(geom, LOW_QUALITY_PARTICLE_COUNT);
      expect(high).toHaveLength(HIGH_QUALITY_PARTICLE_COUNT * 3);
      expect(low).toHaveLength(LOW_QUALITY_PARTICLE_COUNT * 3);
      expect(Number.isFinite(high[0])).toBe(true);
      expect(Number.isFinite(low[0])).toBe(true);
    }
  });

  it('produces distinct geometries for each persona topology', () => {
    const grid = getPersonaGeometryPositions('grid', 2000);
    const dag = getPersonaGeometryPositions('dag', 2000);
    const ribbon = getPersonaGeometryPositions('ribbon', 2000);
    const playground = getPersonaGeometryPositions('playground', 2000);
    const constellation = getPersonaGeometryPositions('constellation', 2000);
    const ambient = getPersonaGeometryPositions('ambient', 2000);

    expect(grid[0]).not.toBe(dag[0]);
    expect(ribbon[0]).not.toBe(playground[0]);
    expect(constellation[0]).not.toBe(ambient[0]);
  });

  it('generates valid random attributes and shader uniforms for 700ms morph & playground', () => {
    expect(MORPH_DURATION_SECONDS).toBe(0.7);
    expect(Object.keys(GEOMETRY_MODE_INDEX)).toHaveLength(6);

    const attrs = generateParticleRandomAttributes(2000);
    expect(attrs).toHaveLength(2000 * 4);

    expect(personaFieldVertexShader).toContain('uMorphProgress');
    expect(personaFieldVertexShader).toContain('uShockwaveAge');
    expect(personaFieldVertexShader).toContain('uShockwaveOrigin');
    expect(personaFieldVertexShader).toContain('uVoxelSnap');
    expect(personaFieldFragmentShader).toContain('vVoxelSnap');
  });
});
