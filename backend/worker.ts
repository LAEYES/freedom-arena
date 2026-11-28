export interface Env {
  DB: D1Database;
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  ALLOWED_ORIGINS: string;
}

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "vary": "Origin",
};

const MAX_BODY_BYTES = 64 * 1024;
const MAX_COLLECTION_ITEMS = 500;

type PlayerPayload = {
  name?: string;
  level?: number;
  xp?: number;
  faction?: string;
  victories?: number;
  zoneId?: string;
  explorationCount?: number;
  lastDiscovery?: string;
  arenaWins?: number;
  equippedCardId?: string | null;
  fusionMaterials?: number;
  worldThreat?: number;
  worldResources?: number;
  worldTile?: { x: number; y: number };
  visitedPoiIds?: string[];
  factionStates?: unknown[];
  npcMemories?: unknown[];
  quests?: unknown[];
  cards?: unknown[];
};

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  });

function allowedOrigins(env: Env): Set<string> {
  return new Set((env.ALLOWED_ORIGINS ?? "").split(",").map((value) => value.trim()).filter(Boolean));
}

function corsHeaders(request: Request, env: Env): HeadersInit {
  const origin = request.headers.get("Origin");
  if (!origin) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type, apikey",
    "access-control-max-age": "600",
    "vary": "Origin",
  };
}

async function authenticate(request: Request, env: Env): Promise<string | null> {
  const authorization = request.headers.get("Authorization");
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) return null;
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("auth_configuration_missing");
  }

  const authUrl = new URL("/auth/v1/user", env.SUPABASE_URL);
  const response = await fetch(authUrl, {
    method: "GET",
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      Authorization: authorization,
      accept: "application/json",
    },
  });
  if (!response.ok) return null;

  const user = await response.json() as { id?: unknown };
  return typeof user.id === "string" && user.id.length <= 64 ? user.id : null;
}

const boundedInt = (value: unknown, fallback: number, min: number, max: number) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(number)));
};

const boundedString = (value: unknown, fallback: string, maxLength: number) =>
  String(value ?? fallback).slice(0, maxLength);

function boundedArray(value: unknown, field: string): unknown[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_COLLECTION_ITEMS) {
    throw new Error("invalid_" + field);
  }
  return value;
}

function normalize(p: PlayerPayload) {
  if (!p || typeof p !== "object" || Array.isArray(p)) throw new Error("invalid_player");
  const tile = p.worldTile ?? { x: 0, y: 0 };
  if (
    typeof tile !== "object" ||
    !Number.isFinite(tile.x) ||
    !Number.isFinite(tile.y) ||
    Math.abs(tile.x) > 1_000_000 ||
    Math.abs(tile.y) > 1_000_000
  ) throw new Error("invalid_world_tile");

  return {
    name: boundedString(p.name, "Arena Player", 24),
    level: boundedInt(p.level, 1, 1, 100_000),
    xp: boundedInt(p.xp, 0, 0, 2_000_000_000),
    faction: boundedString(p.faction, "Aegis", 32),
    victories: boundedInt(p.victories, 0, 0, 2_000_000_000),
    zone_id: boundedString(p.zoneId, "outpost", 64),
    exploration_count: boundedInt(p.explorationCount, 0, 0, 2_000_000_000),
    last_discovery: boundedString(p.lastDiscovery, "", 120),
    arena_wins: boundedInt(p.arenaWins, 0, 0, 2_000_000_000),
    equipped_card_id: p.equippedCardId == null ? null : boundedString(p.equippedCardId, "", 128),
    fusion_materials: boundedInt(p.fusionMaterials, 0, 0, 2_000_000_000),
    world_threat: boundedInt(p.worldThreat, 1, 1, 2_000_000_000),
    world_resources: boundedInt(p.worldResources, 0, 0, 2_000_000_000),
    world_tile: JSON.stringify({ x: Math.trunc(tile.x), y: Math.trunc(tile.y) }),
    visited_poi_ids: JSON.stringify(boundedArray(p.visitedPoiIds, "visited_poi_ids")),
    faction_states: JSON.stringify(boundedArray(p.factionStates, "faction_states")),
    npc_memories: JSON.stringify(boundedArray(p.npcMemories, "npc_memories")),
    quests: JSON.stringify(boundedArray(p.quests, "quests")),
    cards: JSON.stringify(boundedArray(p.cards, "cards")),
  };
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
    const origin = request.headers.get("Origin");
    const allowed = allowedOrigins(env);
    if (origin && !allowed.has(origin)) return json({ error: "origin_not_allowed" }, 403);

    const headers = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "freedom-arena-api" }, 200, headers);
    }

    if (url.pathname === "/player" && (request.method === "GET" || request.method === "POST")) {
      let userId: string | null;
      try {
        userId = await authenticate(request, env);
      } catch {
        return json({ error: "authentication_service_unavailable" }, 503, headers);
      }
      if (!userId) return json({ error: "unauthorized" }, 401, headers);

      if (request.method === "GET") {
        try {
          const row = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(userId).first();
          return json({ player: row ? fromRow(row as Record<string, unknown>) : null }, 200, headers);
        } catch {
          return json({ error: "database_read_failed" }, 500, headers);
        }
      }

      const contentLength = Number(request.headers.get("Content-Length") ?? 0);
      if (contentLength > MAX_BODY_BYTES) return json({ error: "payload_too_large" }, 413, headers);
      if (!request.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
        return json({ error: "content_type_must_be_json" }, 415, headers);
      }

      let body: { player?: PlayerPayload } | null;
      try {
        const raw = await request.text();
        if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
          return json({ error: "payload_too_large" }, 413, headers);
        }
        body = JSON.parse(raw) as { player?: PlayerPayload };
      } catch {
        return json({ error: "invalid_json" }, 400, headers);
      }
      if (!body?.player) return json({ error: "invalid_payload" }, 400, headers);

      let p;
      try {
        p = normalize(body.player);
      } catch {
        return json({ error: "invalid_player_payload" }, 400, headers);
      }

      try {
        await env.DB.prepare(`INSERT INTO players (
          id,name,level,xp,faction,victories,zone_id,exploration_count,last_discovery,
          arena_wins,equipped_card_id,fusion_materials,world_threat,world_resources,
          world_tile,visited_poi_ids,faction_states,npc_memories,quests,cards,updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(id) DO UPDATE SET
          name=excluded.name,level=excluded.level,xp=excluded.xp,faction=excluded.faction,
          victories=excluded.victories,zone_id=excluded.zone_id,exploration_count=excluded.exploration_count,
          last_discovery=excluded.last_discovery,arena_wins=excluded.arena_wins,
          equipped_card_id=excluded.equipped_card_id,fusion_materials=excluded.fusion_materials,
          world_threat=excluded.world_threat,world_resources=excluded.world_resources,
          world_tile=excluded.world_tile,visited_poi_ids=excluded.visited_poi_ids,
          faction_states=excluded.faction_states,npc_memories=excluded.npc_memories,
          quests=excluded.quests,cards=excluded.cards,updated_at=CURRENT_TIMESTAMP`).bind(
          userId,p.name,p.level,p.xp,p.faction,p.victories,p.zone_id,p.exploration_count,
          p.last_discovery,p.arena_wins,p.equipped_card_id,p.fusion_materials,p.world_threat,
          p.world_resources,p.world_tile,p.visited_poi_ids,p.faction_states,p.npc_memories,p.quests,p.cards
        ).run();

        const row = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(userId).first();
        return json({ player: row ? fromRow(row as Record<string, unknown>) : null }, 200, headers);
      } catch {
        return json({ error: "database_write_failed" }, 500, headers);
      }
    }

    return json({ error: "not_found" }, 404, headers);
  },
};
