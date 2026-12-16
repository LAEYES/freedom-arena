import { describe, expect, it } from 'vitest';
import { WorldInstanceManager } from './WorldInstanceManager';

function createRunningWorld(manager: WorldInstanceManager, id = 'world-1') {
  manager.create({ id, seed: 42, generatorVersion: 2, protocolVersion: 1, capacity: 4 });
  manager.transition(id, 'LOADING');
  manager.transition(id, 'READY');
  manager.transition(id, 'RUNNING');
  manager.registerZone(id, `${id}-zone-a`, 2);
  manager.startZone(`${id}-zone-a`);
  return `${id}-zone-a`;
}

describe('WorldInstanceManager', () => {
  it('creates an instance and enforces the lifecycle state machine', () => {
    const manager = new WorldInstanceManager();
    expect(manager.create({ id: 'w', seed: 7, generatorVersion: 2, protocolVersion: 1 }).state).toBe('CREATING');
    expect(() => manager.transition('w', 'RUNNING')).toThrow(/invalid/);
    expect(manager.transition('w', 'LOADING').state).toBe('LOADING');
    expect(manager.transition('w', 'READY').state).toBe('READY');
    expect(manager.transition('w', 'RUNNING').state).toBe('RUNNING');
  });

  it('rejects duplicate IDs and invalid generation metadata', () => {
    const manager = new WorldInstanceManager();
    manager.create({ id: 'w', seed: 7, generatorVersion: 2, protocolVersion: 1 });
    expect(() => manager.create({ id: 'w', seed: 8, generatorVersion: 2, protocolVersion: 1 })).toThrow(/already exists/);
    expect(() => manager.create({ id: 'bad', seed: -1, generatorVersion: 2, protocolVersion: 1 })).toThrow(RangeError);
  });

  it('places players only in running worlds and zones, enforcing capacity', () => {
    const manager = new WorldInstanceManager();
    const zoneId = createRunningWorld(manager);
    manager.attachPlayer('world-1', zoneId, 'p1');
    manager.attachPlayer('world-1', zoneId, 'p2');
    expect(() => manager.attachPlayer('world-1', zoneId, 'p3')).toThrow(/zone instance capacity/);
    expect(manager.get('world-1')?.players).toEqual(['p1', 'p2']);
  });

  it('rejects cross-world zone assignment and duplicate player sessions', () => {
    const manager = new WorldInstanceManager();
    const zoneA = createRunningWorld(manager, 'a');
    createRunningWorld(manager, 'b');
    expect(() => manager.attachPlayer('b', zoneA, 'p1')).toThrow(/does not belong/);
    manager.attachPlayer('a', zoneA, 'p1');
    expect(() => manager.attachPlayer('a', zoneA, 'p1')).toThrow(/already attached/);
  });

  it('drains gracefully and stops when the last player disconnects', () => {
    const manager = new WorldInstanceManager();
    const zoneId = createRunningWorld(manager);
    manager.attachPlayer('world-1', zoneId, 'p1');
    expect(manager.beginDrain('world-1').state).toBe('DRAINING');
    expect(() => manager.attachPlayer('world-1', zoneId, 'p2')).toThrow();
    expect(manager.detachPlayer('p1')).toBe(true);
    expect(manager.get('world-1')?.state).toBe('STOPPED');
    expect(manager.getZone(zoneId)?.state).toBe('STOPPED');
    expect(manager.detachPlayer('p1')).toBe(false);
  });

  it('stops immediately when draining an empty world', () => {
    const manager = new WorldInstanceManager();
    createRunningWorld(manager);
    expect(manager.beginDrain('world-1').state).toBe('STOPPED');
  });

  it('records failure reason and releases attached sessions', () => {
    const manager = new WorldInstanceManager();
    const zoneId = createRunningWorld(manager);
    manager.attachPlayer('world-1', zoneId, 'p1');
    const failed = manager.fail('world-1', 'simulation crashed');
    expect(failed.state).toBe('FAILED');
    expect(failed.failureReason).toBe('simulation crashed');
    expect(failed.players).toEqual([]);
    expect(() => manager.attachPlayer('world-1', zoneId, 'p2')).toThrow();
  });

  it('returns defensive snapshots and tracks heartbeat timestamps', () => {
    let now = 100;
    const manager = new WorldInstanceManager({ now: () => now });
    const instance = manager.create({ id: 'w', seed: 1, generatorVersion: 2, protocolVersion: 1 });
    instance.players.push('injected');
    expect(manager.get('w')?.players).toEqual([]);
    manager.transition('w', 'LOADING');
    manager.transition('w', 'READY');
    now = 200;
    expect(manager.heartbeat('w').lastHeartbeatAt).toBe(200);
  });
});
