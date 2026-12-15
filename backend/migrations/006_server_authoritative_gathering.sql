-- Server-authoritative harvesting instances and replay protection.
-- Apply after 005_gathering_professions_artifacts.sql.

CREATE TABLE IF NOT EXISTS world_resource_node_instances (
  instance_id TEXT PRIMARY KEY,
  node_id TEXT NOT NULL REFERENCES gatherable_resource_nodes(node_id),
  zone_id TEXT NOT NULL,
  tile_x INTEGER NOT NULL CHECK(tile_x BETWEEN 0 AND 63),
  tile_y INTEGER NOT NULL CHECK(tile_y BETWEEN 0 AND 63),
  cycle INTEGER NOT NULL DEFAULT 0 CHECK(cycle >= 0),
  available_at INTEGER NOT NULL DEFAULT 0 CHECK(available_at >= 0),
  last_claim_key TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(zone_id,tile_x,tile_y)
);

CREATE INDEX IF NOT EXISTS idx_resource_nodes_zone_available
  ON world_resource_node_instances(zone_id,available_at,tile_x,tile_y);

CREATE TABLE IF NOT EXISTS resource_harvest_claims (
  idempotency_key TEXT PRIMARY KEY,
  instance_id TEXT NOT NULL REFERENCES world_resource_node_instances(instance_id),
  node_cycle INTEGER NOT NULL CHECK(node_cycle >= 0),
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES gatherable_resource_nodes(node_id),
  item_id TEXT NOT NULL REFERENCES item_catalog(item_id),
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  profession_xp INTEGER NOT NULL CHECK(profession_xp > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(instance_id,node_cycle)
);

CREATE INDEX IF NOT EXISTS idx_harvest_claims_player
  ON resource_harvest_claims(player_id,created_at);
