import { isServerTraversable, validateServerMove } from './worldRules';
import { verifySupabaseBearer, type AuthEnv } from './auth';
import { handleEconomyRequest } from './economyRoutes';
import { handleGatheringRequest } from './gatheringRoutes';
import { handleCraftingRequest } from './craftingRoutes';
import { handleArtifactRequest } from './artifactRoutes';

export interface Env extends AuthEnv {
  DB: D1Database;
}

const headers = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type,authorization",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

type PlayerPayload = {
  name?: string; level?: number; xp?: number; faction?: string;
  victories?: number; zoneId?: string; explorationCount?: number;
  lastDiscovery?: string; arenaWins?: number; equippedCardId?: string | null;
  fusionMaterials?: number; worldThreat?: number; worldResources?: number;
  worldTile?: { x: number; y: number }; visitedPoiIds?: string[];
  factionStates?: unknown[]; npcMemories?: unknown[]; quests?: unknown[]; cards?: unknown[];
};

const finiteNumber = (value: unknown, fallback: number) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const normalize = (p: PlayerPayload) => ({
  name: String(p.name ?? "Arena Player").slice(0, 24),
  level: Math.max(1, Math.floor(finiteNumber(p.level, 1))),
  xp: Math.max(0, Math.floor(finiteNumber(p.xp, 0))),
  faction: String(p.faction ?? "Aegis"),
  victories: Math.max(0, Math.floor(finiteNumber(p.victories, 0))),
  zone_id: String(p.zoneId ?? "outpost"),
  exploration_count: Math.max(0, Math.floor(finiteNumber(p.explorationCount, 0))),
  last_discovery: String(p.lastDiscovery ?? "").slice(0, 120),
  arena_wins: Math.max(0, Math.floor(finiteNumber(p.arenaWins, 0))),
  equipped_card_id: p.equippedCardId ?? null,
  fusion_materials: Math.max(0, Math.floor(finiteNumber(p.fusionMaterials, 0))),
  world_threat: Math.max(1, Math.floor(finiteNumber(p.worldThreat, 1))),
  world_resources: Math.max(0, Math.floor(finiteNumber(p.worldResources, 0))),
  world_tile: JSON.stringify(p.worldTile ?? { x: 0, y: 0 }),
  visited_poi_ids: JSON.stringify(Array.isArray(p.visitedPoiIds) ? p.visitedPoiIds : []),
  faction_states: JSON.stringify(Array.isArray(p.factionStates) ? p.factionStates : []),
  npc_memories: JSON.stringify(Array.isArray(p.npcMemories) ? p.npcMemories : []),
  quests: JSON.stringify(Array.isArray(p.quests) ? p.quests : []),
  cards: JSON.stringify(Array.isArray(p.cards) ? p.cards : []),
});



type WorldPosition = { x: number; y: number };
type WorldPresenceRow = {
  player_id: string; zone_id: string; tile_x: number; tile_y: number;
  revision: number; updated_at: string;
};

const isWorldPosition = (value: unknown): value is WorldPosition => {
  if (!value || typeof value !== 'object') return false;
  const point = value as Partial<WorldPosition>;
  return Number.isInteger(point.x) && Number.isInteger(point.y)
    && (point.x as number) >= 0 && (point.x as number) < 64
    && (point.y as number) >= 0 && (point.y as number) < 64;
};

const parseObject = (value: unknown): Record<string, unknown> => {
  try {
    const parsed = JSON.parse(String(value ?? '{}'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const validPlayerId = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= 8 && value.length <= 128 && /^[a-zA-Z0-9:_-]+$/.test(value);

const presencePayload = (row: WorldPresenceRow) => ({
  playerId: row.player_id,
  zoneId: row.zone_id,
  worldTile: { x: row.tile_x, y: row.tile_y },
  revision: row.revision,
  updatedAt: row.updated_at,
});


async function enforceRateLimit(db: D1Database, subject: string, routeKey: string): Promise<boolean> {
  const windowStart = Math.floor(Date.now() / 60_000);
  try {
    const row = await db.prepare(`INSERT INTO api_rate_limits(subject,route_key,window_start,request_count)
      VALUES(?,?,?,1)
      ON CONFLICT(subject,route_key,window_start) DO UPDATE SET request_count=request_count+1
      RETURNING request_count`).bind(subject, routeKey, windowStart).first<{ request_count: number }>();
    if (windowStart % 10 === 0) {
      await db.prepare('DELETE FROM api_rate_limits WHERE window_start < ?').bind(windowStart - 10).run();
    }
    return Number(row?.request_count ?? 0) <= 60;
  } catch {
    // Fail closed: a missing migration or D1 error must not silently disable throttling.
    return false;
  }
}

const parseJson = <T>(value: unknown, fallback: T): T => {
  try {
    return JSON.parse(String(value ?? "")) as T;
  } catch {
    return fallback;
  }
};

const fromRow = (row: Record<string, unknown>) => ({
  name: row.name,
  level: row.level,
  xp: row.xp,
  faction: row.faction,
  victories: row.victories,
  zoneId: row.zone_id,
  explorationCount: row.exploration_count,
  lastDiscovery: row.last_discovery,
  arenaWins: row.arena_wins,
  equippedCardId: row.equipped_card_id,
  fusionMaterials: row.fusion_materials,
  worldThreat: row.world_threat,
  worldResources: row.world_resources,
  worldTile: parseJson(row.world_tile, { x: 0, y: 0 }),
  visitedPoiIds: parseJson(row.visited_poi_ids, []),
  factionStates: parseJson(row.faction_states, []),
  npcMemories: parseJson(row.npc_memories, []),
  quests: parseJson(row.quests, []),
  cards: parseJson(row.cards, []),
});

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "freedom-arena-api", worldSync: "v1" });
    }

    const identity = await verifySupabaseBearer(request, env);
    if (!identity) {
      const configured = Boolean(env.SUPABASE_URL?.trim() && env.SUPABASE_JWT_ISSUER?.trim());
      return json({ error: configured ? "unauthorized" : "auth_not_configured" }, configured ? 401 : 503);
    }
    const routeFamily = url.pathname.startsWith('/world/') ? 'world' : url.pathname === '/player' ? 'player' : 'other';
    if (!await enforceRateLimit(env.DB, identity.subject, routeFamily)) {
      return json({ error: "rate_limited_or_security_migration_missing" }, 429);
    }

    const economyResponse = await handleEconomyRequest(request, env, identity);
    if (economyResponse) return economyResponse;

    const gatheringResponse = await handleGatheringRequest(request, env, identity);
    if (gatheringResponse) return gatheringResponse;

    const craftingResponse = await handleCraftingRequest(request, env, identity);
    if (craftingResponse) return craftingResponse;

    const artifactResponse = await handleArtifactRequest(request, env, identity);
    if (artifactResponse) return artifactResponse;

    const worldRoute = url.pathname.match(/^\/world\/([a-z0-9-]{1,48})\/(snapshot|join|move|heartbeat|state)$/);
    if (worldRoute) {
      const zoneId = worldRoute[1];
      const action = worldRoute[2];

      if (request.method === "GET" && action === "snapshot") {
        try {
          const [zoneState, presence, events] = await Promise.all([
            env.DB.prepare("SELECT revision,state_json,updated_at FROM world_zone_state WHERE zone_id = ?").bind(zoneId).first<Record<string, unknown>>(),
            env.DB.prepare("SELECT player_id,zone_id,tile_x,tile_y,revision,updated_at FROM world_player_presence WHERE zone_id = ? AND updated_at >= datetime('now','-90 seconds') ORDER BY updated_at DESC LIMIT 100").bind(zoneId).all<WorldPresenceRow>(),
            env.DB.prepare("SELECT event_id,player_id,event_type,payload_json,created_at FROM world_event_log WHERE zone_id = ? ORDER BY created_at DESC LIMIT 50").bind(zoneId).all<Record<string, unknown>>(),
          ]);
          return json({
            zoneId,
            state: zoneState ? { revision: zoneState.revision, value: parseObject(zoneState.state_json), updatedAt: zoneState.updated_at } : { revision: 0, value: {}, updatedAt: null },
            players: presence.results.map(presencePayload),
            events: events.results.map(event => ({
              id: event.event_id, playerId: event.player_id, type: event.event_type,
              payload: parseObject(event.payload_json), createdAt: event.created_at,
            })),
          });
        } catch {
          return json({ error: "world_snapshot_failed" }, 500);
        }
      }

      if (request.method === "POST" && action === "join") {
        const body = await request.json().catch(() => null) as { playerId?: unknown; worldTile?: unknown } | null;
        if (!validPlayerId(body?.playerId) || body?.playerId !== identity.subject || !isWorldPosition(body?.worldTile)) {
          return json({ error: "invalid_world_join" }, 400);
        }
        if (!isServerTraversable(body.worldTile.x, body.worldTile.y)) {
          return json({ error: "world_spawn_blocked" }, 422);
        }
        try {
          const row = await env.DB.prepare(`INSERT INTO world_player_presence
            (player_id,zone_id,tile_x,tile_y,revision,updated_at)
            VALUES(?,?,?,?,0,CURRENT_TIMESTAMP)
            ON CONFLICT(player_id) DO UPDATE SET
              tile_x=CASE WHEN world_player_presence.zone_id=excluded.zone_id THEN world_player_presence.tile_x ELSE excluded.tile_x END,
              tile_y=CASE WHEN world_player_presence.zone_id=excluded.zone_id THEN world_player_presence.tile_y ELSE excluded.tile_y END,
              revision=CASE WHEN world_player_presence.zone_id=excluded.zone_id THEN world_player_presence.revision ELSE world_player_presence.revision+1 END,
              zone_id=excluded.zone_id,updated_at=CURRENT_TIMESTAMP
            RETURNING player_id,zone_id,tile_x,tile_y,revision,updated_at`)
            .bind(body.playerId, zoneId, body.worldTile.x, body.worldTile.y)
            .first<WorldPresenceRow>();
          return json({ presence: row ? presencePayload(row) : null });
        } catch {
          return json({ error: "world_join_failed" }, 500);
        }
      }

      if (request.method === "POST" && action === "move") {
        const body = await request.json().catch(() => null) as {
          playerId?: unknown; from?: unknown; to?: unknown; expectedRevision?: unknown;
        } | null;
        if (!body || !validPlayerId(body.playerId) || body.playerId !== identity.subject || !isWorldPosition(body.from) || !isWorldPosition(body.to)
          || !Number.isInteger(body.expectedRevision) || (body.expectedRevision as number) < 0) {
          return json({ error: "invalid_world_move" }, 400);
        }
        const movementValidation = validateServerMove(body.from, body.to);
        if (movementValidation === 'invalid_step') {
          return json({ error: "movement_must_be_cardinal_adjacent" }, 422);
        }
        if (movementValidation === 'terrain_blocked') {
          return json({ error: "movement_terrain_blocked" }, 422);
        }
        const expectedRevision = body.expectedRevision as number;
        const eventId = body.playerId + ':' + (expectedRevision + 1);
        try {
          const results = await env.DB.batch([
            env.DB.prepare(`UPDATE world_player_presence SET
              tile_x=?,tile_y=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP
              WHERE player_id=? AND zone_id=? AND tile_x=? AND tile_y=? AND revision=?`)
              .bind(body.to.x, body.to.y, body.playerId, zoneId, body.from.x, body.from.y, expectedRevision),
            env.DB.prepare(`INSERT OR IGNORE INTO world_event_log
              (event_id,zone_id,player_id,event_type,payload_json,created_at)
              SELECT ?,?,?, 'player_moved',?,CURRENT_TIMESTAMP
              WHERE EXISTS (SELECT 1 FROM world_player_presence
                WHERE player_id=? AND zone_id=? AND tile_x=? AND tile_y=? AND revision=?)`)
              .bind(eventId, zoneId, body.playerId, JSON.stringify({ from: body.from, to: body.to, revision: expectedRevision + 1 }),
                body.playerId, zoneId, body.to.x, body.to.y, expectedRevision + 1),
          ]);
          const changes = Number(results[0]?.meta?.changes ?? 0);
          if (changes !== 1) {
            const current = await env.DB.prepare("SELECT player_id,zone_id,tile_x,tile_y,revision,updated_at FROM world_player_presence WHERE player_id = ?")
              .bind(body.playerId).first<WorldPresenceRow>();
            return json({ error: "movement_conflict", current: current ? presencePayload(current) : null }, 409);
          }
          const current = await env.DB.prepare("SELECT player_id,zone_id,tile_x,tile_y,revision,updated_at FROM world_player_presence WHERE player_id = ?")
            .bind(body.playerId).first<WorldPresenceRow>();
          return json({ presence: current ? presencePayload(current) : null });
        } catch {
          return json({ error: "world_move_failed" }, 500);
        }
      }

      if (request.method === "POST" && action === "heartbeat") {
        const body = await request.json().catch(() => null) as { playerId?: unknown } | null;
        if (!validPlayerId(body?.playerId) || body?.playerId !== identity.subject) return json({ error: "invalid_player_id" }, 400);
        try {
          const row = await env.DB.prepare(`UPDATE world_player_presence SET updated_at=CURRENT_TIMESTAMP
            WHERE player_id=? AND zone_id=?
            RETURNING player_id,zone_id,tile_x,tile_y,revision,updated_at`)
            .bind(body.playerId, zoneId).first<WorldPresenceRow>();
          return row ? json({ presence: presencePayload(row) }) : json({ error: "presence_not_found" }, 404);
        } catch {
          return json({ error: "world_heartbeat_failed" }, 500);
        }
      }

      if (request.method === "POST" && action === "state") {
        return json({ error: "client_zone_state_writes_disabled" }, 403);
      }

      return json({ error: "method_not_allowed" }, 405);
    }

    if (url.pathname === "/player" && request.method === "GET") {
      const id = url.searchParams.get("id");
      if (!id) return json({ error: "missing id" }, 400);
      if (id !== identity.subject) return json({ error: "forbidden_player_id" }, 403);
      try {
        const row = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(id).first();
        return json({ player: row ? fromRow(row as Record<string, unknown>) : null });
      } catch {
        return json({ error: "database_read_failed" }, 500);
      }
    }

    if (url.pathname === "/player" && request.method === "POST") {
      return json({ error: "client_player_state_writes_disabled" }, 403);
    }

    return json({ error: "not_found" }, 404);
  },
};
