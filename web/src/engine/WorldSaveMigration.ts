export const WORLD_SAVE_SCHEMA_VERSION = 2 as const;
export const LEGACY_WORLD_WIDTH = 60;
export const LEGACY_WORLD_HEIGHT = 40;
export const WORLD_V2_WIDTH = 64;
export const WORLD_V2_HEIGHT = 64;

export type Coordinate = { x: number; y: number };

/**
 * Converts old 60×40 player coordinates into the centered 64×64 world.
 * The legacy perimeter was impassable, so edge coordinates are repaired
 * to the canonical V2 spawn instead of being translated into the new map.
 * The function is idempotent: states already marked V2 are never shifted.
 */
export function migrateLegacyCoordinate(position: Coordinate, schemaVersion?: number): Coordinate {
  if (schemaVersion === WORLD_SAVE_SCHEMA_VERSION) {
    return {
      x: Math.max(0, Math.min(WORLD_V2_WIDTH - 1, Math.floor(position.x))),
      y: Math.max(0, Math.min(WORLD_V2_HEIGHT - 1, Math.floor(position.y))),
    };
  }
  const validLegacy = Number.isFinite(position.x) && Number.isFinite(position.y)
    && Number.isInteger(position.x) && Number.isInteger(position.y)
    && position.x > 0 && position.x < LEGACY_WORLD_WIDTH - 1
    && position.y > 0 && position.y < LEGACY_WORLD_HEIGHT - 1;
  if (!validLegacy) return { x: 32, y: 32 };
  return { x: position.x + 2, y: position.y + 12 };
}

export function migrateLegacyPlayerCoordinates<T extends {
  worldSchemaVersion?: number;
  worldTile?: Coordinate;
}>(input: T): { worldTile: Coordinate } {
  const tile = input.worldTile && Number.isFinite(input.worldTile.x) && Number.isFinite(input.worldTile.y)
    ? input.worldTile : { x: 30, y: 20 };
  return { worldTile: migrateLegacyCoordinate(tile, input.worldSchemaVersion) };
}
