import type { AuthIdentity } from './auth';

interface GatheringEnv { DB: D1Database; }

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8' },
});

const validInstanceId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9:_-]{3,96}$/.test(value);
const validIdempotencyKey = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9:_-]{16,96}$/.test(value);

type ResourceNodeRow = {
  instanceId: string; nodeId: string; itemId: string; displayName: string;
  professionId: string; professionName: string; requiredLevel: number;
  professionLevel: number; yieldMin: number; yieldMax: number;
  respawnSeconds: number; tileX: number; tileY: number; availableAt: number;
};

type ClaimRow = {
  idempotency_key: string; instance_id: string; node_id: string; item_id: string;
  quantity: number; profession_xp: number; created_at: string;
};

const claimPayload = (claim: ClaimRow) => ({
  idempotencyKey: claim.idempotency_key,
  instanceId: claim.instance_id,
  nodeId: claim.node_id,
  itemId: claim.item_id,
  quantity: claim.quantity,
  professionXp: claim.profession_xp,
  createdAt: claim.created_at,
});

function randomInt(min: number, max: number): number {
  const range = max - min + 1;
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return min + (bytes[0] % range);
}

/** Must only be called after verifySupabaseBearer and the Worker rate limiter. */
export async function handleGatheringRequest(
  request: Request,
  env: GatheringEnv,
  identity: AuthIdentity,
): Promise<Response | null> {
  const url = new URL(request.url);
  const match = url.pathname.match(/^\/world\/([a-z0-9-]{1,48})\/resources(?:\/([a-zA-Z0-9:_-]{3,96})\/harvest)?$/);
  if (!match) return null;

  const zoneId = match[1];
  const instanceId = match[2];
  const playerId = identity.subject;

  if (request.method === 'GET' && !instanceId) {
    try {
      const presence = await env.DB.prepare(`SELECT tile_x AS tileX,tile_y AS tileY
        FROM world_player_presence
        WHERE player_id=? AND zone_id=? AND updated_at >= datetime('now','-90 seconds')`)
        .bind(playerId, zoneId).first<{ tileX: number; tileY: number }>();
      if (!presence) return json({ error: 'world_presence_required' }, 409);

      const rows = await env.DB.prepare(`SELECT r.instance_id AS instanceId,n.node_id AS nodeId,
        n.item_id AS itemId,i.display_name AS displayName,n.profession_id AS professionId,
        p.display_name AS professionName,n.required_level AS requiredLevel,
        COALESCE(pp.level,1) AS professionLevel,n.yield_min AS yieldMin,
        n.yield_max AS yieldMax,n.respawn_seconds AS respawnSeconds,
        r.tile_x AS tileX,r.tile_y AS tileY,r.available_at AS availableAt
        FROM world_resource_node_instances r
        JOIN gatherable_resource_nodes n ON n.node_id=r.node_id
        JOIN item_catalog i ON i.item_id=n.item_id AND i.enabled=1
        JOIN profession_catalog p ON p.profession_id=n.profession_id
        LEFT JOIN player_professions pp ON pp.player_id=? AND pp.profession_id=n.profession_id
        WHERE r.zone_id=? AND ABS(r.tile_x-?)+ABS(r.tile_y-?) <= 8
        ORDER BY ABS(r.tile_x-?)+ABS(r.tile_y-?),r.instance_id LIMIT 100`)
        .bind(playerId, zoneId, presence.tileX, presence.tileY, presence.tileX, presence.tileY)
        .all<ResourceNodeRow>();
      const now = Math.floor(Date.now() / 1000);
      return json({ zoneId, resources: rows.results.map(node => ({
        ...node,
        distance: Math.abs(node.tileX - presence.tileX) + Math.abs(node.tileY - presence.tileY),
        available: node.availableAt <= now,
        canGather: node.availableAt <= now && node.professionLevel >= node.requiredLevel,
      })) });
    } catch {
      return json({ error: 'resource_list_failed' }, 500);
    }
  }

  if (request.method === 'POST' && instanceId) {
    const body = await request.json().catch(() => null) as { idempotencyKey?: unknown } | null;
    if (!body || !validIdempotencyKey(body.idempotencyKey)) {
      return json({ error: 'invalid_harvest_request' }, 400);
    }
    const idempotencyKey = body.idempotencyKey;

    try {
      const prior = await env.DB.prepare(`SELECT idempotency_key,instance_id,node_id,item_id,
        quantity,profession_xp,created_at FROM resource_harvest_claims WHERE idempotency_key=?`)
        .bind(idempotencyKey).first<ClaimRow>();
      if (prior) {
        if (prior.player_id && prior.player_id !== playerId) return json({ error: 'idempotency_key_conflict' }, 409);
        const owner = await env.DB.prepare('SELECT player_id FROM resource_harvest_claims WHERE idempotency_key=?')
          .bind(idempotencyKey).first<{ player_id: string }>();
        if (owner?.player_id !== playerId) return json({ error: 'idempotency_key_conflict' }, 409);
        return json({ claim: claimPayload(prior), replayed: true });
      }

      const node = await env.DB.prepare(`SELECT n.item_id AS itemId,n.profession_id AS professionId,
        n.required_level AS requiredLevel,n.yield_min AS yieldMin,n.yield_max AS yieldMax,
        n.respawn_seconds AS respawnSeconds,i.stack_limit AS stackLimit
        FROM world_resource_node_instances r
        JOIN gatherable_resource_nodes n ON n.node_id=r.node_id
        JOIN item_catalog i ON i.item_id=n.item_id AND i.enabled=1
        WHERE r.instance_id=? AND r.zone_id=?`)
        .bind(instanceId, zoneId).first<{
          itemId: string; professionId: string; requiredLevel: number;
          yieldMin: number; yieldMax: number; respawnSeconds: number; stackLimit: number;
        }>();
      if (!node) return json({ error: 'resource_node_not_found' }, 404);

      await env.DB.prepare(`INSERT OR IGNORE INTO player_professions(player_id,profession_id,level,experience)
        VALUES(?,?,1,0)`).bind(playerId, node.professionId).run();
      const skill = await env.DB.prepare('SELECT level FROM player_professions WHERE player_id=? AND profession_id=?')
        .bind(playerId, node.professionId).first<{ level: number }>();
      if (!skill || skill.level < node.requiredLevel) {
        return json({ error: 'profession_level_too_low', requiredLevel: node.requiredLevel, currentLevel: skill?.level ?? 1 }, 403);
      }

      const quantity = randomInt(node.yieldMin, node.yieldMax);
      if (quantity > node.stackLimit) return json({ error: 'resource_yield_exceeds_stack_limit' }, 500);
      const professionXp = 10 + node.requiredLevel;

      const results = await env.DB.batch([
        env.DB.prepare(`UPDATE world_resource_node_instances
          SET cycle=cycle+1,available_at=unixepoch()+?,last_claim_key=?,updated_at=CURRENT_TIMESTAMP
          WHERE instance_id=? AND zone_id=? AND available_at<=unixepoch()
            AND EXISTS (
              SELECT 1 FROM world_player_presence p
              WHERE p.player_id=? AND p.zone_id=world_resource_node_instances.zone_id
                AND p.updated_at >= datetime('now','-90 seconds')
                AND ABS(p.tile_x-world_resource_node_instances.tile_x)
                  + ABS(p.tile_y-world_resource_node_instances.tile_y) <= 1
            )
            AND EXISTS (
              SELECT 1 FROM player_professions pp
              JOIN gatherable_resource_nodes n ON n.profession_id=pp.profession_id
              WHERE pp.player_id=? AND pp.profession_id=(
                SELECT profession_id FROM gatherable_resource_nodes
                WHERE node_id=world_resource_node_instances.node_id
              ) AND pp.level >= (
                SELECT required_level FROM gatherable_resource_nodes
                WHERE node_id=world_resource_node_instances.node_id
              )
            )`)
          .bind(node.respawnSeconds, idempotencyKey, instanceId, zoneId, playerId, playerId),
        env.DB.prepare(`INSERT INTO resource_harvest_claims
          (idempotency_key,instance_id,node_cycle,player_id,node_id,item_id,quantity,profession_xp)
          SELECT ?,r.instance_id,r.cycle-1,?,n.node_id,n.item_id,?,?
          FROM world_resource_node_instances r
          JOIN gatherable_resource_nodes n ON n.node_id=r.node_id
          WHERE r.instance_id=? AND r.last_claim_key=? AND r.cycle>0`)
          .bind(idempotencyKey, playerId, quantity, professionXp, instanceId, idempotencyKey),
        env.DB.prepare(`INSERT INTO player_inventory(player_id,item_id,quantity,updated_at)
          SELECT player_id,item_id,quantity,CURRENT_TIMESTAMP
          FROM resource_harvest_claims WHERE idempotency_key=? AND player_id=?
          ON CONFLICT(player_id,item_id) DO UPDATE SET
            quantity=player_inventory.quantity+excluded.quantity,updated_at=CURRENT_TIMESTAMP`)
          .bind(idempotencyKey, playerId),
        env.DB.prepare(`UPDATE player_professions
          SET experience=experience+?,
            level=MIN((SELECT max_level FROM profession_catalog WHERE profession_id=?),
              MAX(level,1+CAST((experience+?)/100 AS INTEGER))),
            updated_at=CURRENT_TIMESTAMP
          WHERE player_id=? AND profession_id=?
            AND EXISTS(SELECT 1 FROM resource_harvest_claims WHERE idempotency_key=? AND player_id=?)`)
          .bind(professionXp, node.professionId, professionXp, playerId, node.professionId, idempotencyKey, playerId),
      ]);

      const changes = results.map(result => Number(result?.meta?.changes ?? 0));
      if (changes.some(change => change !== 1)) {
        return json({ error: 'resource_unavailable_out_of_range_or_conflict' }, 409);
      }
      const claim = await env.DB.prepare(`SELECT idempotency_key,instance_id,node_id,item_id,
        quantity,profession_xp,created_at FROM resource_harvest_claims WHERE idempotency_key=? AND player_id=?`)
        .bind(idempotencyKey, playerId).first<ClaimRow>();
      if (!claim) return json({ error: 'harvest_claim_not_found' }, 500);
      const updatedSkill = await env.DB.prepare('SELECT level,experience FROM player_professions WHERE player_id=? AND profession_id=?')
        .bind(playerId, node.professionId).first<{ level: number; experience: number }>();
      return json({ claim: claimPayload(claim), profession: {
        professionId: node.professionId, level: updatedSkill?.level ?? skill.level,
        experience: updatedSkill?.experience ?? 0,
      } }, 201);
    } catch {
      return json({ error: 'harvest_transaction_failed' }, 409);
    }
  }

  return json({ error: 'method_not_allowed' }, 405);
}
