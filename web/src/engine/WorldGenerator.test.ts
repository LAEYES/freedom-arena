import { describe, expect, it } from 'vitest';
import { generateWorldChunk, sampleWorldTile, WORLD_GENERATOR_VERSION } from './WorldGenerator';

describe('WorldGenerator v2', () => {
  it('is reproducible for identical seed, version and chunk coordinates', () => {
    const a = generateWorldChunk({ seed: 987654321, chunkX: -2, chunkY: 3 });
    const b = generateWorldChunk({ seed: 987654321, chunkX: -2, chunkY: 3 });
    expect(a).toEqual(b);
    expect(a.generatorVersion).toBe(WORLD_GENERATOR_VERSION);
  });

  it('uses global coordinates so adjacent chunk boundaries are identical', () => {
    const west = generateWorldChunk({ seed: 77, chunkX: 0, chunkY: 0, chunkSize: 16 });
    const east = generateWorldChunk({ seed: 77, chunkX: 1, chunkY: 0, chunkSize: 16 });
    for (let y = 0; y < 16; y += 1) {
      const left = west.tiles[y * 16 + 15];
      const right = east.tiles[y * 16];
      expect(right.worldX).toBe(left.worldX + 1);
      expect(right.worldY).toBe(left.worldY);
      const direct = sampleWorldTile(77, right.worldX, right.worldY);
      expect({ ...right, localX: undefined, localY: undefined }).toEqual(direct);
    }
  });

  it('produces valid bounded environmental fields and known biome classes', () => {
    const chunk = generateWorldChunk({ seed: 1234, chunkX: 0, chunkY: 0 });
    expect(chunk.tiles).toHaveLength(256);
    for (const tile of chunk.tiles) {
      expect(tile.height).toBeGreaterThanOrEqual(0);
      expect(tile.height).toBeLessThanOrEqual(100);
      expect(tile.moisture).toBeGreaterThanOrEqual(0);
      expect(tile.moisture).toBeLessThanOrEqual(1);
      expect(tile.temperature).toBeGreaterThanOrEqual(0);
      expect(tile.temperature).toBeLessThanOrEqual(1);
      expect(['alpine', 'highland', 'forest', 'grassland', 'wetland', 'desert']).toContain(tile.biome);
    }
  });

  it('assigns stable chunk-local and global identities for negative coordinates', () => {
    const chunk = generateWorldChunk({ seed: 4, chunkX: -1, chunkY: -2, chunkSize: 8 });
    expect(chunk.tiles[0]).toMatchObject({ worldX: -8, worldY: -16, localX: 0, localY: 0 });
    expect(chunk.tiles[63]).toMatchObject({ worldX: -1, worldY: -9, localX: 7, localY: 7 });
  });

  it('routes downhill flow only when a lower neighbour exists', () => {
    const chunk = generateWorldChunk({ seed: 991, chunkX: -2, chunkY: -2 });
    for (const tile of chunk.tiles) {
      if (!tile.flowDirection) continue;
      const offset = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[tile.flowDirection]!;
      const neighbour = sampleWorldTile(991, tile.worldX + offset[0], tile.worldY + offset[1]);
      expect(neighbour.height).toBeLessThan(tile.height);
    }
  });

  it('rejects invalid coordinates and unsupported generator versions', () => {
    expect(() => generateWorldChunk({ seed: -1, chunkX: 0, chunkY: 0 })).toThrow(RangeError);
    expect(() => generateWorldChunk({ seed: 1, chunkX: 0, chunkY: 0, chunkSize: 2 })).toThrow(RangeError);
    expect(() => generateWorldChunk({ seed: 1, chunkX: 0, chunkY: 0, generatorVersion: 1 })).toThrow(/unsupported/);
  });
});
