import { getServerTerrainTile, isServerTraversable, SERVER_WORLD_SIZE } from './worldRules';

interface ProvisionEnv { DB: D1Database; }

const NODES_BY_BIOME: Record<string, string[]> = {
  highlands: ['node-iron-ore', 'node-copper-ore'],
  dunes: ['node-crystal-sand'],
  sunplains: ['node-sunwood'],
  forest: ['node-dusk-herb'],
  marsh: ['node-deep-fiber'],
  storm_coast: ['node-storm-fish'],
  ruins: ['node-ancient-scrap'],
};

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function adjacentKind(x: number, y: number, kind: string): boolean {
  return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([tx, ty]) =>
    getServerTerrainTile(tx, ty)?.kind === kind);
}

/** Map the authoritative terrain generator to the editorial resource biomes. */
function biomeAt(x: number, y: number, zoneSeed: number): string | null {
  const tile = getServerTerrainTile(x, y);
  if (!tile || !isServerTraversable(x, y)) return null;
  const tieBreak = stableHash(zoneSeed + ':' + x + ':' + y);
  if (tile.kind === 'sand') return 'dunes';
  if (tile.kind === 'forest') return 'forest';
  if (tile.kind !== 'grass') return null;
  if (adjacentKind(x, y, 'water')) return tieBreak % 2 === 0 ? 'marsh' : 'storm_coast';
  if (adjacentKind(x, y, 'rock')) return tieBreak % 2 === 0 ? 'highlands' : 'ruins';
  return 'sunplains';
}

/**
 * Idempotently provisions a deterministic set of resource nodes for a zone.
 * The ledger and all node inserts commit in one D1 batch. It is safe to call
 * from concurrent authenticated requests; UNIQUE(zone_id,tile_x,tile_y) is
 * the final database guard.
 */
export async function ensureWorldResourceNodes(env: ProvisionEnv, zoneId: string): Promise<number> {
  const existing = await env.DB.prepare(
    'SELECT instance_count FROM world_resource_zone_provisioning WHERE zone_id=?',
  ).bind(zoneId).first<{ instance_count: number }>();
  if (existing) return existing.instance_count;

  const statements: D1PreparedStatement[] = [];
  const zoneSeed = stableHash(zoneId);
  let count = 0;

  for (let y = 2; y < SERVER_WORLD_SIZE - 2; y += 1) {
    for (let x = 2; x < SERVER_WORLD_SIZE - 2; x += 1) {
      const biome = biomeAt(x, y, zoneSeed);
      if (!biome || !NODES_BY_BIOME[biome]) continue;
      if (stableHash(zoneId + ':' + x + ':' + y + ':resource-v1') % 31 !== 0) continue;
      const nodeOptions = NODES_BY_BIOME[biome];
      const nodeId = nodeOptions[stableHash(zoneId + ':' + x + ':' + y + ':node') % nodeOptions.length];
      const instanceId = 'res:' + zoneId + ':' + nodeId + ':' + x + ':' + y;
      statements.push(env.DB.prepare(`INSERT OR IGNORE INTO world_resource_node_instances
        (instance_id,node_id,zone_id,tile_x,tile_y,cycle,available_at)
        VALUES(?,?,?,?,?,0,0)`).bind(instanceId, nodeId, zoneId, x, y));
      count += 1;
    }
  }

  statements.push(env.DB.prepare(`INSERT OR IGNORE INTO world_resource_zone_provisioning
    (zone_id,generator_version,instance_count) VALUES(?,1,?)`).bind(zoneId, count));

  await env.DB.batch(statements);
  const saved = await env.DB.prepare(
    'SELECT instance_count FROM world_resource_zone_provisioning WHERE zone_id=?',
  ).bind(zoneId).first<{ instance_count: number }>();
  return saved?.instance_count ?? 0;
}
