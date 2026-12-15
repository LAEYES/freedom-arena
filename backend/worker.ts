import { createTextTo3D, downloadMeshyGlb, getMeshyTask, getStoredMeshyAsset } from "./meshy";

export interface Env {
  DB: D1Database;
  MESHY_API_KEY?: string;
  MESHY_ASSETS: R2Bucket;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  APP_ORIGIN?: string;
}

const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };

function decodeBase64Url(value: string): ArrayBuffer {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  const bytes = Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
  return bytes.buffer as ArrayBuffer;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer as ArrayBuffer;
}

async function accessAllowed(request: Request, env: Env): Promise<boolean> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  try {
    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0]))) as { alg?: string; kid?: string };
    const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1]))) as {
      iss?: string; aud?: string | string[]; exp?: number; nbf?: number;
    };
    const teamDomain = env.ACCESS_TEAM_DOMAIN.replace("https://", "").replace("http://", "").replace(/\/$/, "");
    const issuer = `https://${teamDomain}`;
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== "RS256" || !header.kid || claims.iss !== issuer ||
        !claims.exp || claims.exp <= now || (claims.nbf !== undefined && claims.nbf > now)) return false;

    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!audiences.includes(env.ACCESS_AUD)) return false;

    const certificateResponse = await fetch(`${issuer}/cdn-cgi/access/certs`);
    if (!certificateResponse.ok) return false;
    const certificateSet = await certificateResponse.json() as { keys?: Array<JsonWebKey & { kid?: string }> };
    const jwk = certificateSet.keys?.find((key) => key.kid === header.kid);
    if (!jwk) return false;

    const publicKey = await crypto.subtle.importKey(
      "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"],
    );
    return crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5", publicKey, decodeBase64Url(parts[2]),
      toArrayBuffer(new TextEncoder().encode(`${parts[0]}.${parts[1]}`)),
    );
  } catch {
    return false;
  }
}

function corsHeaders(request: Request, env: Env): Headers {
  const result = new Headers();
  const origin = request.headers.get("Origin");
  if (origin && env.APP_ORIGIN && origin === env.APP_ORIGIN) {
    result.set("access-control-allow-origin", env.APP_ORIGIN);
    result.set("access-control-allow-credentials", "true");
    result.set("access-control-allow-methods", "GET,POST,OPTIONS");
    result.set("access-control-allow-headers", "content-type");
    result.set("vary", "Origin");
  }
  return result;
}

function addCors(response: Response, request: Request, env: Env): Response {
  const merged = new Headers(response.headers);
  corsHeaders(request, env).forEach((value, key) => merged.set(key, value));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: merged });
}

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

async function handleRequest(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!await accessAllowed(request, env)) return json({ error: "unauthorized" }, 401);

    const storedAssetMatch = url.pathname.match(/^\/assets\/([A-Za-z0-9_-]{1,128})\.glb$/);\n    if (storedAssetMatch && request.method === "GET") return getStoredMeshyAsset(storedAssetMatch[1], env);\n\n    const meshyTaskMatch = url.pathname.match(/^\/meshy\/tasks\/([^/]+)(\/glb)?$/);
    if (url.pathname === "/meshy/text-to-3d" && request.method === "POST") return createTextTo3D(request, env);
    if (meshyTaskMatch && request.method === "GET") {
      const taskId = decodeURIComponent(meshyTaskMatch[1]);
      return meshyTaskMatch[2] ? downloadMeshyGlb(taskId, env) : getMeshyTask(taskId, env);
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "freedom-arena-api" });
    }

    if (url.pathname === "/player" && request.method === "GET") {
      const id = url.searchParams.get("id");
      if (!id) return json({ error: "missing id" }, 400);
      try {
        const row = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(id).first();
        return json({ player: row ? fromRow(row as Record<string, unknown>) : null });
      } catch {
        return json({ error: "database_read_failed" }, 500);
      }
    }

    if (url.pathname === "/player" && request.method === "POST") {
      const body = await request.json().catch(() => null) as { id?: string; player?: PlayerPayload } | null;
      const id = body?.id?.trim();
      if (!id || !body?.player) return json({ error: "invalid payload" }, 400);

      const p = normalize(body.player);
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
          id,p.name,p.level,p.xp,p.faction,p.victories,p.zone_id,p.exploration_count,
          p.last_discovery,p.arena_wins,p.equipped_card_id,p.fusion_materials,p.world_threat,
          p.world_resources,p.world_tile,p.visited_poi_ids,p.faction_states,p.npc_memories,p.quests,p.cards
        ).run();

        const row = await env.DB.prepare("SELECT * FROM players WHERE id = ?").bind(id).first();
        return json({ player: row ? fromRow(row as Record<string, unknown>) : null });
      } catch {
        return json({ error: "database_write_failed" }, 500);
      }
    }

    return json({ error: "not_found" }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      const allowed = corsHeaders(request, env);
      if (!allowed.has("access-control-allow-origin")) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: allowed });
    }
    return addCors(await handleRequest(request, env), request, env);
  },
};
