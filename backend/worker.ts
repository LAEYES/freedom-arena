import { createRemoteJWKSet, jwtVerify } from "jose";

export interface Env {
  DB: D1Database;
  APP_ORIGIN: string;
  SUPABASE_URL: string;
  SUPABASE_JWT_AUD: string;
}

type PlayerPayload = {
  name?: string; level?: number; xp?: number; faction?: string;
  victories?: number; zoneId?: string; explorationCount?: number;
  lastDiscovery?: string; arenaWins?: number; equippedCardId?: string | null;
  fusionMaterials?: number; worldThreat?: number; worldResources?: number;
  worldTile?: { x: number; y: number }; visitedPoiIds?: string[];
  factionStates?: unknown[]; npcMemories?: unknown[]; quests?: unknown[];
  cards?: unknown[]; inventory?: unknown[]; professions?: unknown[];
  artifacts?: unknown[]; buildings?: unknown[];
};

const json = (body: unknown, status = 200, origin?: string) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(origin ? {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,authorization",
        "vary": "Origin",
      } : {}),
    },
  });

const finiteNumber = (value: unknown, fallback: number) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const normalize = (p: PlayerPayload) => ({
  name: String(p.name ?? "Arena Player").slice(0, 24),
  level: Math.min(10000, Math.max(1, Math.floor(finiteNumber(p.level, 1)))),
  xp: Math.min(1_000_000_000, Math.max(0, Math.floor(finiteNumber(p.xp, 0)))),
  faction: String(p.faction ?? "Aegis").slice(0, 32),
  victories: Math.min(1_000_000_000, Math.max(0, Math.floor(finiteNumber(p.victories, 0)))),
  zone_id: String(p.zoneId ?? "outpost").slice(0, 64),
  exploration_count: Math.max(0, Math.floor(finiteNumber(p.explorationCount, 0))),
  last_discovery: String(p.lastDiscovery ?? "").slice(0, 120),
  arena_wins: Math.max(0, Math.floor(finiteNumber(p.arenaWins, 0))),
  equipped_card_id: typeof p.equippedCardId === "string" ? p.equippedCardId.slice(0, 128) : null,
  fusion_materials: Math.max(0, Math.floor(finiteNumber(p.fusionMaterials, 0))),
  world_threat: Math.max(1, Math.floor(finiteNumber(p.worldThreat, 1))),
  world_resources: Math.max(0, Math.floor(finiteNumber(p.worldResources, 0))),
  world_tile: JSON.stringify(p.worldTile ?? { x: 0, y: 0 }),
  visited_poi_ids: JSON.stringify(Array.isArray(p.visitedPoiIds) ? p.visitedPoiIds : []),
  faction_states: JSON.stringify(Array.isArray(p.factionStates) ? p.factionStates : []),
  npc_memories: JSON.stringify(Array.isArray(p.npcMemories) ? p.npcMemories : []),
  quests: JSON.stringify(Array.isArray(p.quests) ? p.quests : []),
  cards: JSON.stringify(Array.isArray(p.cards) ? p.cards : []),
  inventory: JSON.stringify(Array.isArray(p.inventory) ? p.inventory : []),
  professions: JSON.stringify(Array.isArray(p.professions) ? p.professions : []),
  artifacts: JSON.stringify(Array.isArray(p.artifacts) ? p.artifacts : []),
  buildings: JSON.stringify(Array.isArray(p.buildings) ? p.buildings : []),
});

const parseJson = <T>(value: unknown, fallback: T): T => {
  try { return JSON.parse(String(value ?? "")) as T; } catch { return fallback; }
};

const fromRow = (row: Record<string, unknown>) => ({
  name: row.name, level: row.level, xp: row.xp, faction: row.faction,
  victories: row.victories, zoneId: row.zone_id,
  explorationCount: row.exploration_count, lastDiscovery: row.last_discovery,
  arenaWins: row.arena_wins, equippedCardId: row.equipped_card_id,
  fusionMaterials: row.fusion_materials, worldThreat: row.world_threat,
  worldResources: row.world_resources,
  worldTile: parseJson(row.world_tile, { x: 0, y: 0 }),
  visitedPoiIds: parseJson(row.visited_poi_ids, []),
  factionStates: parseJson(row.faction_states, []),
  npcMemories: parseJson(row.npc_memories, []),
  quests: parseJson(row.quests, []), cards: parseJson(row.cards, []),
  inventory: parseJson(row.inventory, []), professions: parseJson(row.professions, []),
  artifacts: parseJson(row.artifacts, []), buildings: parseJson(row.buildings, []),
});

const jwksByUrl = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getSupabaseJwks(supabaseUrl: string) {
  const base = supabaseUrl.endsWith("/") ? supabaseUrl.slice(0, -1) : supabaseUrl;
  const issuer = `${base}/auth/v1`;
  const jwksUrl = `${issuer}/.well-known/jwks.json`;
  let jwks = jwksByUrl.get(jwksUrl);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwksUrl));
    jwksByUrl.set(jwksUrl, jwks);
  }
  return { issuer, jwks };
}

async function authenticatedSubject(request: Request, env: Env): Promise<string | null> {
  const authorization = request.headers.get("authorization");
  const token = authorization?.slice(0, 7).toLowerCase() === "bearer " ? authorization.slice(7).trim() : "";
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_JWT_AUD) return null;
  try {
    const { issuer, jwks } = getSupabaseJwks(env.SUPABASE_URL);
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      audience: env.SUPABASE_JWT_AUD,
      algorithms: ["ES256", "RS256"],
    });
    return typeof payload.sub === "string" && payload.sub.length <= 256 ? payload.sub : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const allowedOrigin = env.APP_ORIGIN;
    if (origin && origin !== allowedOrigin) return json({ error: "origin_not_allowed" }, 403);

    if (request.method === "OPTIONS") {
      if (!origin || origin !== allowedOrigin) return json({ error: "origin_not_allowed" }, 403);
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": allowedOrigin,
          "access-control-allow-methods": "GET,POST,OPTIONS",
          "access-control-allow-headers": "content-type,authorization",
          "vary": "Origin",
        },
      });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "freedom-arena-api" }, 200, origin === allowedOrigin ? origin : undefined);
    }

    if (url.pathname !== "/player" || !["GET", "POST"].includes(request.method)) {
      return json({ error: "not_found" }, 404, origin === allowedOrigin ? origin : undefined);
    }

    const subject = await authenticatedSubject(request, env);
    if (!subject) return json({ error: "unauthorized" }, 401, origin === allowedOrigin ? origin : undefined);

    if (request.method === "GET") {
      try {
        const row = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(subject).first();
        return json({ player: row ? fromRow(row as Record<string, unknown>) : null }, 200, origin === allowedOrigin ? origin : undefined);
      } catch {
        return json({ error: "database_read_failed" }, 500, origin === allowedOrigin ? origin : undefined);
      }
    }

    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > 256_000) return json({ error: "payload_too_large" }, 413, origin === allowedOrigin ? origin : undefined);
    const body = await request.json().catch(() => null) as { player?: PlayerPayload } | null;
    if (!body?.player || typeof body.player !== "object" || Array.isArray(body.player)) {
      return json({ error: "invalid_payload" }, 400, origin === allowedOrigin ? origin : undefined);
    }

    const p = normalize(body.player);
    try {
      await env.DB.prepare(`INSERT INTO players (
        id,name,level,xp,faction,victories,zone_id,exploration_count,last_discovery,
        arena_wins,equipped_card_id,fusion_materials,world_threat,world_resources,
        world_tile,visited_poi_ids,faction_states,npc_memories,quests,cards,inventory,professions,artifacts,buildings,updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET
        name=excluded.name,level=excluded.level,xp=excluded.xp,faction=excluded.faction,
        victories=excluded.victories,zone_id=excluded.zone_id,exploration_count=excluded.exploration_count,
        last_discovery=excluded.last_discovery,arena_wins=excluded.arena_wins,
        equipped_card_id=excluded.equipped_card_id,fusion_materials=excluded.fusion_materials,
        world_threat=excluded.world_threat,world_resources=excluded.world_resources,
        world_tile=excluded.world_tile,visited_poi_ids=excluded.visited_poi_ids,
        faction_states=excluded.faction_states,npc_memories=excluded.npc_memories,
        quests=excluded.quests,cards=excluded.cards,inventory=excluded.inventory,
        professions=excluded.professions,artifacts=excluded.artifacts,buildings=excluded.buildings,
        updated_at=CURRENT_TIMESTAMP`).bind(
        subject,p.name,p.level,p.xp,p.faction,p.victories,p.zone_id,p.exploration_count,
        p.last_discovery,p.arena_wins,p.equipped_card_id,p.fusion_materials,p.world_threat,
        p.world_resources,p.world_tile,p.visited_poi_ids,p.faction_states,p.npc_memories,
        p.quests,p.cards,p.inventory,p.professions,p.artifacts,p.buildings
      ).run();

      const row = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(subject).first();
      return json({ player: row ? fromRow(row as Record<string, unknown>) : null }, 200, origin === allowedOrigin ? origin : undefined);
    } catch {
      return json({ error: "database_write_failed" }, 500, origin === allowedOrigin ? origin : undefined);
    }
  },
};
