import {
  DEFAULT_CHUNK_SIZE,
  generateWorldChunk,
  type GenerateChunkOptions,
  type WorldChunk,
  type WorldTile,
} from './WorldGenerator';

export type ChunkManagerOptions = {
  seed: number;
  chunkSize?: number;
  maxCachedChunks?: number;
  generatorVersion?: number;
};

export type ChunkCoordinate = { x: number; y: number };
export type TileMutation = Partial<Pick<WorldTile,
  'height' | 'moisture' | 'temperature' | 'biome' | 'terrain' | 'walkable' | 'flowDirection' | 'poi'
>>;
export type PersistedTileMutation = {
  worldX: number;
  worldY: number;
  patch: TileMutation;
};

function chunkKey(x: number, y: number): string {
  return `${x}:${y}`;
}

function tileKey(x: number, y: number): string {
  return `${x}:${y}`;
}

function floorDiv(value: number, divisor: number): number {
  return Math.floor(value / divisor);
}

/**
 * Bounded in-memory chunk cache. Generated base data and player mutations are
 * stored separately; cache eviction never discards the mutation journal.
 */
export class WorldChunkManager {
  readonly seed: number;
  readonly chunkSize: number;
  readonly maxCachedChunks: number;
  readonly generatorVersion: number;

  private readonly cache = new Map<string, WorldChunk>();
  private readonly mutations = new Map<string, PersistedTileMutation>();

  constructor(options: ChunkManagerOptions) {
    this.seed = options.seed;
    this.chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;
    this.maxCachedChunks = options.maxCachedChunks ?? 81;
    this.generatorVersion = options.generatorVersion ?? 2;
    if (!Number.isSafeInteger(this.maxCachedChunks) || this.maxCachedChunks < 1) {
      throw new RangeError('maxCachedChunks must be a positive integer');
    }
    // Validate generation settings once, before the manager can be used.
    generateWorldChunk({
      seed: this.seed, chunkX: 0, chunkY: 0,
      chunkSize: this.chunkSize, generatorVersion: this.generatorVersion,
    });
  }

  get cachedChunkCount(): number {
    return this.cache.size;
  }

  get mutationCount(): number {
    return this.mutations.size;
  }

  getCachedChunkCoordinates(): ChunkCoordinate[] {
    return [...this.cache.values()].map(chunk => ({ x: chunk.chunkX, y: chunk.chunkY }));
  }

  private generate(x: number, y: number): WorldChunk {
    const options: GenerateChunkOptions = {
      seed: this.seed, chunkX: x, chunkY: y,
      chunkSize: this.chunkSize, generatorVersion: this.generatorVersion,
    };
    return generateWorldChunk(options);
  }

  /** Load a chunk, refreshing its LRU position. */
  loadChunk(chunkX: number, chunkY: number): WorldChunk {
    if (!Number.isSafeInteger(chunkX) || !Number.isSafeInteger(chunkY)) {
      throw new RangeError('chunk coordinates must be safe integers');
    }
    const key = chunkKey(chunkX, chunkY);
    const cached = this.cache.get(key);
    if (cached) {
      this.cache.delete(key);
      this.cache.set(key, cached);
      return this.materialize(cached);
    }
    const generated = this.generate(chunkX, chunkY);
    this.cache.set(key, generated);
    this.evictOverflow();
    return this.materialize(generated);
  }

  /** Load the square chunk window around the player's current chunk. */
  loadAround(center: ChunkCoordinate, radius: number): WorldChunk[] {
    if (!Number.isSafeInteger(center.x) || !Number.isSafeInteger(center.y)) {
      throw new RangeError('center chunk coordinates must be safe integers');
    }
    if (!Number.isSafeInteger(radius) || radius < 0 || radius > 32) {
      throw new RangeError('radius must be an integer from 0 to 32');
    }
    const required = (radius * 2 + 1) ** 2;
    if (required > this.maxCachedChunks) {
      throw new RangeError('cache capacity is smaller than the requested active window');
    }

    const chunks: WorldChunk[] = [];
    // Center first, then outward rings: the player chunk is most recently used.
    for (let ring = 0; ring <= radius; ring += 1) {
      for (let y = center.y - ring; y <= center.y + ring; y += 1) {
        for (let x = center.x - ring; x <= center.x + ring; x += 1) {
          if (Math.max(Math.abs(x - center.x), Math.abs(y - center.y)) !== ring) continue;
          chunks.push(this.loadChunk(x, y));
        }
      }
    }
    this.evictOutside(center, radius);
    // Keep the player's current chunk hottest in the LRU cache.
    this.loadChunk(center.x, center.y);
    return chunks;
  }

  /** Unload all cached chunks outside the requested square window. */
  evictOutside(center: ChunkCoordinate, radius: number): number {
    let removed = 0;
    for (const [key, chunk] of this.cache) {
      if (Math.max(Math.abs(chunk.chunkX - center.x), Math.abs(chunk.chunkY - center.y)) > radius) {
        this.cache.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  /** Read a tile by global world coordinates, loading its owning chunk on demand. */
  getTile(worldX: number, worldY: number): WorldTile {
    if (!Number.isSafeInteger(worldX) || !Number.isSafeInteger(worldY)) {
      throw new RangeError('world coordinates must be safe integers');
    }
    const chunkX = floorDiv(worldX, this.chunkSize);
    const chunkY = floorDiv(worldY, this.chunkSize);
    const chunk = this.loadChunk(chunkX, chunkY);
    const localX = worldX - chunkX * this.chunkSize;
    const localY = worldY - chunkY * this.chunkSize;
    return chunk.tiles[localY * this.chunkSize + localX];
  }

  /** Record a persistent world mutation; immutable identity/coordinate fields cannot be changed. */
  mutateTile(worldX: number, worldY: number, patch: TileMutation): WorldTile {
    const current = this.getTile(worldX, worldY);
    const key = tileKey(worldX, worldY);
    const previous = this.mutations.get(key)?.patch ?? {};
    const merged = { ...previous, ...patch };
    this.mutations.set(key, { worldX, worldY, patch: merged });
    return { ...current, ...patch, worldX, worldY };
  }

  /** Export mutation records for the application's save/API layer. */
  exportMutations(): PersistedTileMutation[] {
    return [...this.mutations.values()]
      .sort((a, b) => a.worldY - b.worldY || a.worldX - b.worldX)
      .map(entry => ({ ...entry, patch: { ...entry.patch } }));
  }

  /** Restore mutation records without rewriting generated base terrain or save formats. */
  importMutations(records: PersistedTileMutation[]): void {
    for (const record of records) {
      if (!Number.isSafeInteger(record.worldX) || !Number.isSafeInteger(record.worldY)
        || !record.patch || typeof record.patch !== 'object') {
        throw new TypeError('invalid persisted tile mutation');
      }
    }
    for (const record of records) {
      const key = tileKey(record.worldX, record.worldY);
      const previous = this.mutations.get(key)?.patch ?? {};
      this.mutations.set(key, {
        worldX: record.worldX,
        worldY: record.worldY,
        patch: { ...previous, ...record.patch },
      });
    }
  }

  private materialize(base: WorldChunk): WorldChunk {
    let changed = false;
    const tiles = base.tiles.map(tile => {
      const mutation = this.mutations.get(tileKey(tile.worldX, tile.worldY));
      if (!mutation) return tile;
      changed = true;
      return { ...tile, ...mutation.patch };
    });
    return changed ? { ...base, tiles } : base;
  }

  private evictOverflow(): void {
    while (this.cache.size > this.maxCachedChunks) {
      const oldest = this.cache.keys().next().value as string | undefined;
      if (oldest === undefined) break;
      this.cache.delete(oldest);
    }
  }
}
