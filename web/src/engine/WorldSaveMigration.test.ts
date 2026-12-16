import { describe, expect, it } from 'vitest';
import { migrateLegacyCoordinate, migrateLegacyPlayerCoordinates } from './WorldSaveMigration';

describe('legacy world save migration', () => {
  it('centers the old player coordinate in the 64×64 world', () => {
    expect(migrateLegacyCoordinate({ x: 30, y: 20 })).toEqual({ x: 32, y: 32 });
    expect(migrateLegacyCoordinate({ x: 0, y: 0 })).toEqual({ x: 32, y: 32 });
    expect(migrateLegacyCoordinate({ x: 59, y: 39 })).toEqual({ x: 32, y: 32 });
    expect(migrateLegacyCoordinate({ x: 1, y: 1 })).toEqual({ x: 3, y: 13 });
  });
  it('does not shift V2 coordinates a second time', () => {
    expect(migrateLegacyCoordinate({ x: 32, y: 32 }, 2)).toEqual({ x: 32, y: 32 });
  });
  it('uses the safe spawn for invalid legacy coordinates', () => {
    expect(migrateLegacyCoordinate({ x: 60, y: 40 })).toEqual({ x: 32, y: 32 });
    expect(migrateLegacyPlayerCoordinates({ worldTile: { x: -1, y: 0 } })).toEqual({ worldTile: { x: 32, y: 32 } });
  });
});
