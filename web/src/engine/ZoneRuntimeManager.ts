import { WorldChunkManager, type ChunkCoordinate } from './WorldChunkManager';
import type { PoiKind, WorldChunk } from './WorldGenerator';
import { WorldInstanceManager, type ZoneInstance } from './WorldInstanceManager';

export type ZoneRuntimeState = 'INACTIVE' | 'LOADING' | 'ACTIVE' | 'DRAINING' | 'STOPPED' | 'FAILED';
export type ZoneSpawnKind = 'creature' | 'hostile' | 'resource' | 'poi';
export type ZoneSpawn = {
  id: string;
  kind: ZoneSpawnKind;
  archetype: string;
  worldX: number;
  worldY: number;
  active: boolean;
};
export type ZoneEvent = {
  id: string;
  kind: 'patrol' | 'resource_surge' | 'world_boss' | 'discovery';
  startsAtTick: number;
  endsAtTick: number;
};
export type ZoneRuntimeSnapshot = {
  id: string;
  worldId: string;
  state: ZoneRuntimeState;
  center: ChunkCoordinate;
  radius: number;
  loadedChunks: number;
  spawns: ZoneSpawn[];
  events: ZoneEvent[];
  tick: number;
  failureReason: string | null;
};
export type CreateZoneRuntimeOptions = {
  id: string;
  worldId: string;
  center: ChunkCoordinate;
  radius?: number;
  capacity?: number;
  maxSpawns?: number;
};
export type ZoneRuntimeManagerOptions = {
  maxCachedChunks?: number;
  chunkSize?: number;
};

function stableHash(value: string, seed: number): number {
  let hash = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x85ebca6b) >>> 0;
    hash ^= hash >>> 13;
  }
  return hash >>> 0;
}

function poiArchetype(kind: PoiKind): string {
  return ({ shrine: 'ancient_shrine', ruins: 'forgotten_ruins', cave: 'mountain_cave', camp: 'abandoned_camp' })[kind];
}

/**
 * Coordinates logical zone lifecycle, chunk residency and deterministic spawn
 * descriptors. It deliberately does not instantiate Babylon meshes or decide
 * combat outcomes; the renderer consumes snapshots and the server simulation
 * remains authoritative for interactions.
 */
export class ZoneRuntimeManager {
  private readonly runtimes = new Map<string, ZoneRuntimeSnapshot>();
  private readonly chunksByZone = new Map<string, WorldChunk[]>();
  private readonly chunksByWorld = new Map<string, WorldChunkManager>();
  private readonly maxSpawns: number;

  constructor(
    private readonly instances: WorldInstanceManager,
    options: ZoneRuntimeManagerOptions = {},
  ) {
    this.maxSpawns = options.maxCachedChunks ?? 81;
    if (!Number.isSafeInteger(this.maxSpawns) || this.maxSpawns < 1) {
      throw new RangeError('maxCachedChunks must be a positive integer');
    }
    this.chunkOptions = { maxCachedChunks: options.maxCachedChunks ?? 81, chunkSize: options.chunkSize ?? 16 };
  }

  private readonly chunkOptions: Required<ZoneRuntimeManagerOptions>;

  create(options: CreateZoneRuntimeOptions): ZoneRuntimeSnapshot {
    if (!options.id.trim() || !options.worldId.trim()) throw new TypeError('zone and world IDs must not be empty');
    if (this.runtimes.has(options.id)) throw new Error(`zone runtime already exists: ${options.id}`);
    const world = this.instances.get(options.worldId);
    if (!world || world.state !== 'RUNNING') throw new Error('world instance must be RUNNING');
    const center = { x: options.center.x, y: options.center.y };
    if (!Number.isSafeInteger(center.x) || !Number.isSafeInteger(center.y)) throw new RangeError('zone center must use integer chunk coordinates');
    const radius = options.radius ?? 1;
    if (!Number.isSafeInteger(radius) || radius < 0 || radius > 8) throw new RangeError('zone radius must be an integer from 0 to 8');
    const capacity = options.capacity ?? 64;
    if (!Number.isSafeInteger(capacity) || capacity < 1) throw new RangeError('zone capacity must be positive');
    const maxSpawns = options.maxSpawns ?? 256;
    if (!Number.isSafeInteger(maxSpawns) || maxSpawns < 1) throw new RangeError('maxSpawns must be positive');

    this.instances.registerZone(options.worldId, options.id, capacity);
    const runtime: ZoneRuntimeSnapshot = {
      id: options.id, worldId: options.worldId, state: 'INACTIVE', center, radius,
      loadedChunks: 0, spawns: [], events: [], tick: 0, failureReason: null,
    };
    this.runtimes.set(options.id, runtime);
    this.spawnCaps.set(options.id, maxSpawns);
    return this.snapshot(runtime);
  }

  private readonly spawnCaps = new Map<string, number>();

  activate(zoneId: string): ZoneRuntimeSnapshot {
    const runtime = this.requireRuntime(zoneId);
    if (runtime.state !== 'INACTIVE') throw new Error(`zone cannot activate from ${runtime.state}`);
    runtime.state = 'LOADING';
    try {
      const world = this.instances.get(runtime.worldId);
      if (!world) throw new Error('world instance not found');
      let chunks = this.chunksByWorld.get(runtime.worldId);
      if (!chunks) {
        chunks = new WorldChunkManager({
          seed: world.seed,
          generatorVersion: world.generatorVersion,
          chunkSize: this.chunkOptions.chunkSize,
          maxCachedChunks: this.chunkOptions.maxCachedChunks,
        });
        this.chunksByWorld.set(runtime.worldId, chunks);
      }
      const loaded = chunks.loadAround(runtime.center, runtime.radius);
      const spawns = this.buildSpawns(zoneId, world.seed, loaded, this.spawnCaps.get(zoneId) ?? 256);
      this.chunksByZone.set(zoneId, loaded);
      runtime.loadedChunks = loaded.length;
      runtime.spawns = spawns;
      runtime.events = this.buildEvents(zoneId, world.seed);
      this.instances.startZone(zoneId);
      runtime.state = 'ACTIVE';
      return this.snapshot(runtime);
    } catch (error) {
      runtime.state = 'FAILED';
      runtime.failureReason = error instanceof Error ? error.message : String(error);
      throw error;
    }
  }

  enter(zoneId: string, playerId: string): void {
    const runtime = this.requireRuntime(zoneId);
    if (runtime.state !== 'ACTIVE') throw new Error('zone runtime must be ACTIVE');
    this.instances.attachPlayer(runtime.worldId, zoneId, playerId);
  }

  leave(playerId: string): boolean {
    return this.instances.detachPlayer(playerId);
  }

  /** Advance deterministic world-event windows; no timers or wall-clock assumptions. */
  advance(zoneId: string, ticks = 1): ZoneRuntimeSnapshot {
    const runtime = this.requireRuntime(zoneId);
    if (runtime.state !== 'ACTIVE') throw new Error('only ACTIVE zones can advance');
    if (!Number.isSafeInteger(ticks) || ticks < 1 || ticks > 10000) throw new RangeError('ticks must be an integer from 1 to 10000');
    runtime.tick += ticks;
    return this.snapshot(runtime);
  }

  activeEvents(zoneId: string): ZoneEvent[] {
    const runtime = this.requireRuntime(zoneId);
    return runtime.events.filter(event => runtime.tick >= event.startsAtTick && runtime.tick < event.endsAtTick)
      .map(event => ({ ...event }));
  }

  deactivate(zoneId: string): ZoneRuntimeSnapshot {
    const runtime = this.requireRuntime(zoneId);
    if (runtime.state !== 'ACTIVE') throw new Error(`zone cannot deactivate from ${runtime.state}`);
    const zone = this.instances.getZone(zoneId);
    if (zone && zone.players.length > 0) throw new Error('zone cannot deactivate while players remain attached');
    runtime.state = 'DRAINING';
    runtime.spawns = [];
    runtime.events = [];
    runtime.loadedChunks = 0;
    this.chunksByZone.delete(zoneId);
    runtime.state = 'STOPPED';
    return this.snapshot(runtime);
  }

  get(zoneId: string): ZoneRuntimeSnapshot | null {
    const runtime = this.runtimes.get(zoneId);
    return runtime ? this.snapshot(runtime) : null;
  }

  list(): ZoneRuntimeSnapshot[] {
    return [...this.runtimes.values()].map(runtime => this.snapshot(runtime));
  }

  getChunkManager(worldId: string): WorldChunkManager | null {
    return this.chunksByWorld.get(worldId) ?? null;
  }

  private buildSpawns(zoneId: string, seed: number, chunks: WorldChunk[], cap: number): ZoneSpawn[] {
    const result: ZoneSpawn[] = [];
    for (const chunk of chunks) {
      for (const tile of chunk.tiles) {
        if (result.length >= cap) return result;
        if (tile.poi) {
          result.push({
            id: `${zoneId}:poi:${tile.worldX}:${tile.worldY}`,
            kind: 'poi', archetype: poiArchetype(tile.poi),
            worldX: tile.worldX, worldY: tile.worldY, active: true,
          });
        }
        const roll = stableHash(`${tile.worldX}:${tile.worldY}`, seed) % 997;
        if (tile.walkable && roll < 3 && result.length < cap) {
          result.push({
            id: `${zoneId}:wildlife:${tile.worldX}:${tile.worldY}`,
            kind: 'creature', archetype: tile.biome === 'alpine' ? 'mountain_goat' : 'wildlife',
            worldX: tile.worldX, worldY: tile.worldY, active: true,
          });
        } else if (tile.walkable && roll >= 3 && roll < 7 && result.length < cap) {
          result.push({
            id: `${zoneId}:hostile:${tile.worldX}:${tile.worldY}`,
            kind: 'hostile', archetype: tile.biome === 'alpine' ? 'frost_wolf' : 'wild_bandit',
            worldX: tile.worldX, worldY: tile.worldY, active: true,
          });
        }
        if (tile.walkable && roll >= 7 && roll < 12 && result.length < cap) {
          result.push({
            id: `${zoneId}:resource:${tile.worldX}:${tile.worldY}`,
            kind: 'resource', archetype: tile.biome === 'forest' ? 'herb_cluster' : 'forage_node',
            worldX: tile.worldX, worldY: tile.worldY, active: true,
          });
        }
      }
    }
    return result;
  }

  private buildEvents(zoneId: string, seed: number): ZoneEvent[] {
    const offset = stableHash(zoneId, seed) % 240;
    return [
      { id: `${zoneId}:event:patrol`, kind: 'patrol', startsAtTick: 120 + offset, endsAtTick: 240 + offset },
      { id: `${zoneId}:event:resource`, kind: 'resource_surge', startsAtTick: 480 + offset, endsAtTick: 720 + offset },
      { id: `${zoneId}:event:discovery`, kind: 'discovery', startsAtTick: 900 + offset, endsAtTick: 1020 + offset },
    ];
  }

  private requireRuntime(id: string): ZoneRuntimeSnapshot {
    const runtime = this.runtimes.get(id);
    if (!runtime) throw new Error(`unknown zone runtime: ${id}`);
    return runtime;
  }

  private snapshot(runtime: ZoneRuntimeSnapshot): ZoneRuntimeSnapshot {
    return {
      ...runtime,
      center: { ...runtime.center },
      spawns: runtime.spawns.map(spawn => ({ ...spawn })),
      events: runtime.events.map(event => ({ ...event })),
    };
  }
}
