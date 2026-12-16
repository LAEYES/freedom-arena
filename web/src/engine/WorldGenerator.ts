/**
 * Freedom Arena — deterministic procedural world generator.
 * Pure generation layer: it does not mutate SimulationKernel state or saves.
 */
export const WORLD_GENERATOR_VERSION = 2 as const;
export const DEFAULT_CHUNK_SIZE = 16 as const;

export type Biome = 'alpine' | 'highland' | 'forest' | 'grassland' | 'wetland' | 'desert';
export type WorldTerrain = 'grass' | 'forest' | 'water' | 'rock' | 'sand';
export type FlowDirection = 'N' | 'E' | 'S' | 'W' | null;
export type PoiKind = 'shrine' | 'ruins' | 'cave' | 'camp';

export type WorldTile = {
  worldX: number;
  worldY: number;
  localX: number;
  localY: number;
  height: number;
  moisture: number;
  temperature: number;
  biome: Biome;
  terrain: WorldTerrain;
  walkable: boolean;
  flowDirection: FlowDirection;
  poi: PoiKind | null;
};

export type WorldChunk = {
  seed: number;
  generatorVersion: typeof WORLD_GENERATOR_VERSION;
  chunkX: number;
  chunkY: number;
  chunkSize: number;
  tiles: WorldTile[];
};

export type GenerateChunkOptions = {
  seed: number;
  chunkX: number;
  chunkY: number;
  chunkSize?: number;
  generatorVersion?: number;
};

const DIRECTIONS: ReadonlyArray<{ dx: number; dy: number; direction: Exclude<FlowDirection, null> }> = [
  { dx: 0, dy: -1, direction: 'N' },
  { dx: 1, dy: 0, direction: 'E' },
  { dx: 0, dy: 1, direction: 'S' },
  { dx: -1, dy: 0, direction: 'W' },
];

function integerHash(seed: number, x: number, y: number, salt: number): number {
  let value = (seed ^ Math.imul(x | 0, 0x1f123bb5) ^ Math.imul(y | 0, 0x5f356495) ^ salt) | 0;
  value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
  value = Math.imul(value ^ (value >>> 12), 0x297a2d39);
  return (value ^ (value >>> 15)) >>> 0;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function lattice(seed: number, x: number, y: number, salt: number): number {
  return integerHash(seed, x, y, salt) / 0xffffffff;
}

/** Continuous value noise sampled in global coordinates; chunk edges cannot reset the field. */
function valueNoise(seed: number, x: number, y: number, scale: number, salt: number): number {
  const gx = x / scale;
  const gy = y / scale;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const tx = smooth(gx - x0);
  const ty = smooth(gy - y0);
  const a = lattice(seed, x0, y0, salt);
  const b = lattice(seed, x0 + 1, y0, salt);
  const c = lattice(seed, x0, y0 + 1, salt);
  const d = lattice(seed, x0 + 1, y0 + 1, salt);
  const top = a + (b - a) * tx;
  const bottom = c + (d - c) * tx;
  return top + (bottom - top) * ty;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function sampleFields(seed: number, x: number, y: number) {
  const broad = valueNoise(seed, x, y, 128, 0x13579bdf);
  const medium = valueNoise(seed, x, y, 48, 0x2468ace0);
  const detail = valueNoise(seed, x, y, 16, 0x10293847);
  const ridge = 1 - Math.abs(2 * valueNoise(seed, x, y, 72, 0x55667788) - 1);
  const elevation = clamp01(0.52 * broad + 0.27 * medium + 0.13 * detail + 0.08 * ridge);
  const moisture = clamp01(0.58 * valueNoise(seed, x, y, 96, 0x31415926)
    + 0.27 * valueNoise(seed, x, y, 32, 0x27182818)
    + 0.15 * (1 - elevation));
  const latitude = Math.abs(y) / (Math.abs(y) + 420);
  const temperature = clamp01(0.82 - elevation * 0.43 - latitude * 0.24
    + (valueNoise(seed, x, y, 180, 0xabcdef01) - 0.5) * 0.12);
  return {
    height: Math.round(elevation * 1000) / 10,
    moisture: Math.round(moisture * 1000) / 1000,
    temperature: Math.round(temperature * 1000) / 1000,
  };
}

function classifyBiome(height: number, moisture: number, temperature: number): Biome {
  if (height >= 76 || temperature < 0.2) return 'alpine';
  if (height >= 60) return 'highland';
  if (moisture >= 0.76 && height < 38) return 'wetland';
  if (temperature >= 0.72 && moisture < 0.34) return 'desert';
  if (moisture >= 0.52) return 'forest';
  return 'grassland';
}

function poiAt(seed: number, x: number, y: number, biome: Biome, height: number): PoiKind | null {
  if (height < 12 || height > 82) return null;
  const roll = integerHash(seed, x, y, 0x6a09e667) % 4096;
  if (roll >= 8) return null;
  const kinds: PoiKind[] = biome === 'alpine' || biome === 'highland'
    ? ['shrine', 'cave', 'ruins', 'camp']
    : ['camp', 'ruins', 'shrine', 'cave'];
  return kinds[integerHash(seed, x, y, 0xbb67ae85) % kinds.length];
}

function sampleTile(seed: number, worldX: number, worldY: number, chunkX: number, chunkY: number, chunkSize: number): WorldTile {
  const fields = sampleFields(seed, worldX, worldY);
  const biome = classifyBiome(fields.height, fields.moisture, fields.temperature);
  const terrain: WorldTerrain = fields.height < 19 || (fields.height < 25 && fields.moisture > 0.72)
    ? 'water'
    : fields.height > 70 ? 'rock'
      : biome === 'desert' ? 'sand'
        : biome === 'forest' || biome === 'wetland' ? 'forest' : 'grass';
  const flow = DIRECTIONS
    .map(entry => ({ ...entry, height: sampleFields(seed, worldX + entry.dx, worldY + entry.dy).height }))
    .sort((a, b) => a.height - b.height)[0];
  const flowDirection: FlowDirection = flow.height + 0.05 < fields.height ? flow.direction : null;
  const walkable = terrain !== 'water' && terrain !== 'rock';
  return {
    worldX, worldY,
    localX: worldX - chunkX * chunkSize,
    localY: worldY - chunkY * chunkSize,
    ...fields, biome, terrain, walkable, flowDirection,
    poi: walkable ? poiAt(seed, worldX, worldY, biome, fields.height) : null,
  };
}

export function generateWorldChunk(options: GenerateChunkOptions): WorldChunk {
  const { seed, chunkX, chunkY } = options;
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const version = options.generatorVersion ?? WORLD_GENERATOR_VERSION;
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('seed must be an unsigned 32-bit integer');
  if (!Number.isSafeInteger(chunkX) || !Number.isSafeInteger(chunkY)) throw new RangeError('chunk coordinates must be safe integers');
  if (!Number.isSafeInteger(chunkSize) || chunkSize < 4 || chunkSize > 128) throw new RangeError('chunkSize must be an integer from 4 to 128');
  if (version !== WORLD_GENERATOR_VERSION) throw new RangeError(`unsupported world generator version: ${version}`);

  const tiles: WorldTile[] = [];
  for (let localY = 0; localY < chunkSize; localY += 1) {
    for (let localX = 0; localX < chunkSize; localX += 1) {
      const worldX = chunkX * chunkSize + localX;
      const worldY = chunkY * chunkSize + localY;
      tiles.push(sampleTile(seed, worldX, worldY, chunkX, chunkY, chunkSize));
    }
  }
  return { seed: seed >>> 0, generatorVersion: WORLD_GENERATOR_VERSION, chunkX, chunkY, chunkSize, tiles };
}

/** Sample any world coordinate without generating or retaining a full chunk. */
export function sampleWorldTile(seed: number, worldX: number, worldY: number): Omit<WorldTile, 'localX' | 'localY'> {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('seed must be an unsigned 32-bit integer');
  if (!Number.isSafeInteger(worldX) || !Number.isSafeInteger(worldY)) throw new RangeError('world coordinates must be safe integers');
  const fields = sampleFields(seed, worldX, worldY);
  const biome = classifyBiome(fields.height, fields.moisture, fields.temperature);
  const terrain: WorldTerrain = fields.height < 19 || (fields.height < 25 && fields.moisture > 0.72)
    ? 'water'
    : fields.height > 70 ? 'rock'
      : biome === 'desert' ? 'sand'
        : biome === 'forest' || biome === 'wetland' ? 'forest' : 'grass';
  const flow = DIRECTIONS
    .map(entry => ({ ...entry, height: sampleFields(seed, worldX + entry.dx, worldY + entry.dy).height }))
    .sort((a, b) => a.height - b.height)[0];
  const flowDirection: FlowDirection = flow.height + 0.05 < fields.height ? flow.direction : null;
  const walkable = terrain !== 'water' && terrain !== 'rock';
  return { worldX, worldY, ...fields, biome, terrain, walkable, flowDirection,
    poi: walkable ? poiAt(seed, worldX, worldY, biome, fields.height) : null };
}
