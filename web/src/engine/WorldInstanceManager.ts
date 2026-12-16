export type WorldInstanceState =
  | 'CREATING'
  | 'LOADING'
  | 'READY'
  | 'RUNNING'
  | 'DRAINING'
  | 'STOPPED'
  | 'FAILED';

export type ZoneInstance = {
  id: string;
  worldId: string;
  capacity: number;
  players: string[];
  state: 'READY' | 'RUNNING' | 'DRAINING' | 'STOPPED';
};

export type WorldInstance = {
  id: string;
  seed: number;
  generatorVersion: number;
  protocolVersion: number;
  state: WorldInstanceState;
  capacity: number;
  players: string[];
  zones: string[];
  createdAt: number;
  updatedAt: number;
  lastHeartbeatAt: number;
  failureReason: string | null;
};

export type CreateWorldInstanceOptions = {
  id: string;
  seed: number;
  generatorVersion: number;
  protocolVersion: number;
  capacity?: number;
};

export type WorldInstanceManagerOptions = {
  defaultCapacity?: number;
  now?: () => number;
};

const ALLOWED: Record<WorldInstanceState, readonly WorldInstanceState[]> = {
  CREATING: ['LOADING', 'FAILED'],
  LOADING: ['READY', 'FAILED'],
  READY: ['RUNNING', 'DRAINING', 'FAILED'],
  RUNNING: ['DRAINING', 'FAILED'],
  DRAINING: ['STOPPED', 'FAILED'],
  STOPPED: [],
  FAILED: [],
};

function cloneInstance(instance: WorldInstance): WorldInstance {
  return { ...instance, players: [...instance.players], zones: [...instance.zones] };
}

function requireNonEmpty(value: string, field: string): void {
  if (!value.trim()) throw new TypeError(`${field} must not be empty`);
}

/**
 * In-memory lifecycle and placement registry for logical game-world instances.
 * Persistence, networking and process orchestration are intentionally injected
 * at a higher layer; this class never pretends that an in-memory record is durable.
 */
export class WorldInstanceManager {
  private readonly instances = new Map<string, WorldInstance>();
  private readonly zones = new Map<string, ZoneInstance>();
  private readonly playerToWorld = new Map<string, string>();
  private readonly now: () => number;
  readonly defaultCapacity: number;

  constructor(options: WorldInstanceManagerOptions = {}) {
    this.defaultCapacity = options.defaultCapacity ?? 200;
    this.now = options.now ?? Date.now;
    if (!Number.isSafeInteger(this.defaultCapacity) || this.defaultCapacity < 1) {
      throw new RangeError('defaultCapacity must be a positive safe integer');
    }
  }

  create(options: CreateWorldInstanceOptions): WorldInstance {
    requireNonEmpty(options.id, 'id');
    if (this.instances.has(options.id)) throw new Error(`world instance already exists: ${options.id}`);
    if (!Number.isSafeInteger(options.seed) || options.seed < 0 || options.seed > 0xffffffff) {
      throw new RangeError('seed must be an unsigned 32-bit integer');
    }
    if (!Number.isSafeInteger(options.generatorVersion) || options.generatorVersion < 1) {
      throw new RangeError('generatorVersion must be a positive integer');
    }
    if (!Number.isSafeInteger(options.protocolVersion) || options.protocolVersion < 1) {
      throw new RangeError('protocolVersion must be a positive integer');
    }
    const capacity = options.capacity ?? this.defaultCapacity;
    if (!Number.isSafeInteger(capacity) || capacity < 1) throw new RangeError('capacity must be a positive integer');
    const timestamp = this.now();
    const instance: WorldInstance = {
      id: options.id,
      seed: options.seed,
      generatorVersion: options.generatorVersion,
      protocolVersion: options.protocolVersion,
      state: 'CREATING',
      capacity,
      players: [],
      zones: [],
      createdAt: timestamp,
      updatedAt: timestamp,
      lastHeartbeatAt: timestamp,
      failureReason: null,
    };
    this.instances.set(instance.id, instance);
    return cloneInstance(instance);
  }

  transition(id: string, next: WorldInstanceState): WorldInstance {
    const instance = this.requireInstance(id);
    if (!ALLOWED[instance.state].includes(next)) {
      throw new Error(`invalid world instance transition: ${instance.state} -> ${next}`);
    }
    instance.state = next;
    this.touch(instance);
    if (next === 'STOPPED' || next === 'FAILED') this.removeAllPlayers(instance);
    if (next === 'STOPPED') {
      for (const zoneId of instance.zones) {
        const zone = this.zones.get(zoneId);
        if (zone) zone.state = 'STOPPED';
      }
    }
    return cloneInstance(instance);
  }

  fail(id: string, reason: string): WorldInstance {
    requireNonEmpty(reason, 'reason');
    const instance = this.requireInstance(id);
    if (!ALLOWED[instance.state].includes('FAILED')) {
      throw new Error(`cannot fail terminal world instance: ${instance.state}`);
    }
    instance.failureReason = reason;
    return this.transition(id, 'FAILED');
  }

  heartbeat(id: string): WorldInstance {
    const instance = this.requireInstance(id);
    if (instance.state !== 'READY' && instance.state !== 'RUNNING' && instance.state !== 'DRAINING') {
      throw new Error(`heartbeat not accepted in state ${instance.state}`);
    }
    instance.lastHeartbeatAt = this.now();
    this.touch(instance);
    return cloneInstance(instance);
  }

  registerZone(worldId: string, zoneId: string, capacity: number): ZoneInstance {
    requireNonEmpty(zoneId, 'zoneId');
    const world = this.requireInstance(worldId);
    if (world.state !== 'READY' && world.state !== 'RUNNING') {
      throw new Error(`cannot register zone while world is ${world.state}`);
    }
    if (this.zones.has(zoneId)) throw new Error(`zone already exists: ${zoneId}`);
    if (!Number.isSafeInteger(capacity) || capacity < 1) throw new RangeError('zone capacity must be positive');
    const zone: ZoneInstance = { id: zoneId, worldId, capacity, players: [], state: 'READY' };
    this.zones.set(zoneId, zone);
    world.zones.push(zoneId);
    this.touch(world);
    return { ...zone, players: [] };
  }

  startZone(zoneId: string): ZoneInstance {
    const zone = this.requireZone(zoneId);
    const world = this.requireInstance(zone.worldId);
    if (world.state !== 'RUNNING') throw new Error('world instance must be RUNNING before its zones');
    if (zone.state !== 'READY') throw new Error(`zone cannot start from ${zone.state}`);
    zone.state = 'RUNNING';
    return { ...zone, players: [...zone.players] };
  }

  attachPlayer(worldId: string, zoneId: string, playerId: string): WorldInstance {
    requireNonEmpty(playerId, 'playerId');
    const world = this.requireInstance(worldId);
    const zone = this.requireZone(zoneId);
    if (zone.worldId !== worldId) throw new Error('zone does not belong to world instance');
    if (world.state !== 'RUNNING' || zone.state !== 'RUNNING') throw new Error('world and zone must be RUNNING');
    if (this.playerToWorld.has(playerId)) throw new Error(`player already attached: ${playerId}`);
    if (world.players.length >= world.capacity) throw new Error('world instance capacity reached');
    if (zone.players.length >= zone.capacity) throw new Error('zone instance capacity reached');
    world.players.push(playerId);
    zone.players.push(playerId);
    this.playerToWorld.set(playerId, worldId);
    this.touch(world);
    return cloneInstance(world);
  }

  detachPlayer(playerId: string): boolean {
    const worldId = this.playerToWorld.get(playerId);
    if (!worldId) return false;
    const world = this.requireInstance(worldId);
    world.players = world.players.filter(id => id !== playerId);
    for (const zoneId of world.zones) {
      const zone = this.zones.get(zoneId);
      if (zone) zone.players = zone.players.filter(id => id !== playerId);
    }
    this.playerToWorld.delete(playerId);
    this.touch(world);
    if (world.state === 'DRAINING' && world.players.length === 0) this.transition(worldId, 'STOPPED');
    return true;
  }

  beginDrain(id: string): WorldInstance {
    const instance = this.transition(id, 'DRAINING');
    for (const zoneId of instance.zones) {
      const zone = this.zones.get(zoneId);
      if (zone && zone.state !== 'STOPPED') zone.state = 'DRAINING';
    }
    if (instance.players.length === 0) return this.transition(id, 'STOPPED');
    return this.get(id)!;
  }

  get(id: string): WorldInstance | null {
    const instance = this.instances.get(id);
    return instance ? cloneInstance(instance) : null;
  }

  getZone(id: string): ZoneInstance | null {
    const zone = this.zones.get(id);
    return zone ? { ...zone, players: [...zone.players] } : null;
  }

  list(): WorldInstance[] {
    return [...this.instances.values()].map(cloneInstance);
  }

  private requireInstance(id: string): WorldInstance {
    const instance = this.instances.get(id);
    if (!instance) throw new Error(`unknown world instance: ${id}`);
    return instance;
  }

  private requireZone(id: string): ZoneInstance {
    const zone = this.zones.get(id);
    if (!zone) throw new Error(`unknown zone instance: ${id}`);
    return zone;
  }

  private removeAllPlayers(instance: WorldInstance): void {
    for (const playerId of instance.players) this.playerToWorld.delete(playerId);
    instance.players = [];
    for (const zoneId of instance.zones) {
      const zone = this.zones.get(zoneId);
      if (zone) zone.players = [];
    }
  }

  private touch(instance: WorldInstance): void {
    instance.updatedAt = this.now();
  }
}
