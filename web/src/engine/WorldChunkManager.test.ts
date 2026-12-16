import { describe, expect, it } from 'vitest';
import { WorldChunkManager } from './WorldChunkManager';

describe('WorldChunkManager', () => {
  it('loads a square neighborhood around the player chunk', () => {
    const manager = new WorldChunkManager({ seed: 42, maxCachedChunks: 25 });
    const chunks = manager.loadAround({ x: 3, y: -2 }, 2);
    expect(chunks).toHaveLength(25);
    expect(manager.cachedChunkCount).toBe(25);
    expect(chunks.some(chunk => chunk.chunkX === 3 && chunk.chunkY === -2)).toBe(true);
  });

  it('evicts distant chunks while respecting the LRU capacity', () => {
    const manager = new WorldChunkManager({ seed: 42, maxCachedChunks: 4, chunkSize: 8 });
    manager.loadChunk(0, 0);
    manager.loadChunk(1, 0);
    manager.loadChunk(2, 0);
    manager.loadChunk(3, 0);
    manager.loadChunk(4, 0);
    expect(manager.cachedChunkCount).toBe(4);
    expect(manager.getCachedChunkCoordinates()).not.toContainEqual({ x: 0, y: 0 });
  });

  it('preserves tile mutations after the owning chunk is evicted and regenerated', () => {
    const manager = new WorldChunkManager({ seed: 17, maxCachedChunks: 1, chunkSize: 8 });
    const changed = manager.mutateTile(2, 3, { terrain: 'rock', walkable: false, height: 91 });
    expect(changed.terrain).toBe('rock');
    manager.loadChunk(1, 0);
    expect(manager.cachedChunkCount).toBe(1);
    const restored = manager.getTile(2, 3);
    expect(restored).toMatchObject({ terrain: 'rock', walkable: false, height: 91 });
    expect(manager.mutationCount).toBe(1);
  });

  it('exports and restores mutation records independently of the generated cache', () => {
    const first = new WorldChunkManager({ seed: 7, chunkSize: 8 });
    first.mutateTile(-1, -9, { terrain: 'sand', walkable: true });
    const snapshot = first.exportMutations();
    const second = new WorldChunkManager({ seed: 7, chunkSize: 8 });
    second.importMutations(snapshot);
    expect(second.getTile(-1, -9)).toMatchObject({ terrain: 'sand', walkable: true });
    expect(second.exportMutations()).toEqual(snapshot);
  });

  it('uses mathematical floor for negative global coordinates', () => {
    const manager = new WorldChunkManager({ seed: 9, chunkSize: 16 });
    const tile = manager.getTile(-1, -17);
    expect(tile).toMatchObject({ worldX: -1, worldY: -17, localX: 15, localY: 15 });
  });

  it('rejects invalid active windows and cache configurations', () => {
    expect(() => new WorldChunkManager({ seed: 1, maxCachedChunks: 0 })).toThrow(RangeError);
    const manager = new WorldChunkManager({ seed: 1, maxCachedChunks: 8 });
    expect(() => manager.loadAround({ x: 0, y: 0 }, 2)).toThrow(/capacity/);
  });
});
