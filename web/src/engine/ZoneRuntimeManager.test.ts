import { describe, expect, it } from 'vitest';
import { WorldInstanceManager } from './WorldInstanceManager';
import { ZoneRuntimeManager } from './ZoneRuntimeManager';

function runningWorld() {
  const instances = new WorldInstanceManager();
  instances.create({ id: 'world-a', seed: 12345, generatorVersion: 2, protocolVersion: 1, capacity: 100 });
  instances.transition('world-a', 'LOADING');
  instances.transition('world-a', 'READY');
  instances.transition('world-a', 'RUNNING');
  return instances;
}

describe('ZoneRuntimeManager', () => {
  it('loads deterministic chunks and creates stable spawn descriptors', () => {
    const instances = runningWorld();
    const zones = new ZoneRuntimeManager(instances, { maxCachedChunks: 9 });
    zones.create({ id: 'zone-a', worldId: 'world-a', center: { x: 0, y: 0 }, radius: 1 });
    const first = zones.activate('zone-a');
    expect(first.state).toBe('ACTIVE');
    expect(first.loadedChunks).toBe(9);
    expect(first.spawns.length).toBeGreaterThan(0);
    const descriptors = first.spawns.map(({ id, kind, archetype, worldX, worldY }) => ({ id, kind, archetype, worldX, worldY }));
    const secondInstances = runningWorld();
    const secondZones = new ZoneRuntimeManager(secondInstances, { maxCachedChunks: 9 });
    secondZones.create({ id: 'zone-a', worldId: 'world-a', center: { x: 0, y: 0 }, radius: 1 });
    const second = secondZones.activate('zone-a');
    expect(second.spawns.map(({ id, kind, archetype, worldX, worldY }) => ({ id, kind, archetype, worldX, worldY }))).toEqual(descriptors);
  });

  it('attaches and detaches players through the world instance authority', () => {
    const instances = runningWorld();
    const zones = new ZoneRuntimeManager(instances, { maxCachedChunks: 1 });
    zones.create({ id: 'zone-a', worldId: 'world-a', center: { x: 0, y: 0 }, radius: 0 });
    zones.activate('zone-a');
    zones.enter('zone-a', 'player-1');
    expect(instances.getZone('zone-a')?.players).toEqual(['player-1']);
    expect(zones.leave('player-1')).toBe(true);
    expect(instances.getZone('zone-a')?.players).toEqual([]);
  });

  it('advances event windows deterministically without wall-clock timers', () => {
    const instances = runningWorld();
    const zones = new ZoneRuntimeManager(instances, { maxCachedChunks: 1 });
    zones.create({ id: 'zone-a', worldId: 'world-a', center: { x: 0, y: 0 }, radius: 0 });
    zones.activate('zone-a');
    const before = zones.activeEvents('zone-a');
    expect(before).toEqual([]);
    // The seed-derived event offset varies from 0 to 239 ticks.
    // Advance deterministically until the first scheduled event window.
    let foundEvent = false;
    for (let tick = 0; tick < 1400 && !foundEvent; tick += 1) {
      zones.advance('zone-a');
      foundEvent = zones.activeEvents('zone-a').length > 0;
    }
    expect(foundEvent).toBe(true);
  });

  it('rejects invalid lifecycle transitions and deactivation with attached players', () => {
    const instances = runningWorld();
    const zones = new ZoneRuntimeManager(instances, { maxCachedChunks: 1 });
    zones.create({ id: 'zone-a', worldId: 'world-a', center: { x: 0, y: 0 }, radius: 0 });
    expect(() => zones.enter('zone-a', 'p1')).toThrow(/ACTIVE/);
    zones.activate('zone-a');
    zones.enter('zone-a', 'p1');
    expect(() => zones.deactivate('zone-a')).toThrow(/players remain/);
    zones.leave('p1');
    expect(zones.deactivate('zone-a').state).toBe('STOPPED');
  });

  it('validates chunk-window capacity before activation', () => {
    const instances = runningWorld();
    const zones = new ZoneRuntimeManager(instances, { maxCachedChunks: 1 });
    zones.create({ id: 'zone-a', worldId: 'world-a', center: { x: 0, y: 0 }, radius: 1 });
    expect(() => zones.activate('zone-a')).toThrow(/cache capacity/);
    expect(zones.get('zone-a')?.state).toBe('FAILED');
  });
});
