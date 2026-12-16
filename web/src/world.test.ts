import { describe, expect, it } from 'vitest';
import { canWalkTile, findTilePath, moveTile } from './world';

describe('world navigation', () => {
  it('finds a walkable route from the starter spawn to a distant tile', () => {
    const path = findTilePath({ x: 30, y: 20 }, { x: 34, y: 20 });
    expect(path.length).toBeGreaterThan(1);
    expect(path[0]).toEqual({ x: 30, y: 20 });
    expect(path[path.length - 1]).toEqual({ x: 34, y: 20 });
    expect(path.every(tile => canWalkTile(tile.x, tile.y))).toBe(true);
  });

  it('rejects blocked destinations instead of returning a partial route', () => {
    expect(findTilePath({ x: 30, y: 20 }, { x: 0, y: 0 })).toEqual([]);
  });

  it('moves one legal tile at a time and never enters blocked terrain', () => {
    const start = { x: 30, y: 20 };
    const next = moveTile(start, { x: 32, y: 20 });
    expect(next).not.toEqual(start);
    expect(canWalkTile(next.x, next.y)).toBe(true);
  });
});
