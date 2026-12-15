-- Freedom Arena: persistent world spawn, item inventory and player market.
-- Apply after 003_fa_world_035_security.sql. D1/SQLite compatible.
-- Renumbered from PR #40 migration 002 to avoid collision with 002_world_sync.sql.

CREATE TABLE IF NOT EXISTS item_catalog (
  item_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  rarity TEXT NOT NULL CHECK (rarity IN ('common','uncommon','rare','epic','legendary')),
  category TEXT NOT NULL CHECK (category IN ('material','consumable','equipment')),
  base_value INTEGER NOT NULL CHECK (base_value >= 0),
  stack_limit INTEGER NOT NULL CHECK (stack_limit > 0),
  tradeable INTEGER NOT NULL DEFAULT 1 CHECK (tradeable IN (0,1)),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1))
);

INSERT OR IGNORE INTO item_catalog
  (item_id, display_name, rarity, category, base_value, stack_limit, tradeable)
VALUES
  ('scrap-metal', 'Métal récupéré', 'common', 'material', 4, 999, 1),
  ('fiber-reed', 'Fibre des dunes', 'common', 'material', 3, 999, 1),
  ('eclipse-shard', 'Éclat d’éclipse', 'rare', 'material', 28, 99, 1),
  ('field-medkit', 'Kit médical', 'uncommon', 'consumable', 18, 20, 1),
  ('relic-core', 'Noyau relique', 'epic', 'material', 120, 20, 1);

CREATE TABLE IF NOT EXISTS player_wallets (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  credits INTEGER NOT NULL DEFAULT 0 CHECK (credits >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO player_wallets (player_id, credits)
SELECT id, 0 FROM players;

CREATE TABLE IF NOT EXISTS player_inventory (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES item_catalog(item_id),
  quantity INTEGER NOT NULL CHECK (quantity >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (player_id, item_id)
);

CREATE TABLE IF NOT EXISTS world_spawn_instances (
  spawn_id TEXT PRIMARY KEY,
  zone_id TEXT NOT NULL,
  spawn_cycle INTEGER NOT NULL CHECK (spawn_cycle >= 0),
  slot_index INTEGER NOT NULL CHECK (slot_index >= 0),
  entity_kind TEXT NOT NULL CHECK (entity_kind IN ('creature','resource','elite')),
  entity_level INTEGER NOT NULL CHECK (entity_level >= 1),
  tile_x INTEGER NOT NULL CHECK (tile_x >= 0),
  tile_y INTEGER NOT NULL CHECK (tile_y >= 0),
  state TEXT NOT NULL DEFAULT 'alive' CHECK (state IN ('alive','defeated','harvested','despawned')),
  spawned_at INTEGER NOT NULL,
  despawn_at INTEGER NOT NULL,
  UNIQUE (zone_id, spawn_cycle, slot_index)
);

CREATE INDEX IF NOT EXISTS idx_spawn_zone_state_expiry
  ON world_spawn_instances(zone_id, state, despawn_at);

CREATE TABLE IF NOT EXISTS encounter_loot_claims (
  encounter_id TEXT NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  rewards_json TEXT NOT NULL CHECK (json_valid(rewards_json)),
  claimed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (encounter_id, player_id)
);

CREATE TABLE IF NOT EXISTS player_market_listings (
  listing_id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES item_catalog(item_id),
  quantity_initial INTEGER NOT NULL CHECK (quantity_initial > 0),
  quantity_remaining INTEGER NOT NULL CHECK (quantity_remaining >= 0 AND quantity_remaining <= quantity_initial),
  unit_price INTEGER NOT NULL CHECK (unit_price > 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','filled','cancelled')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_market_open_item_price
  ON player_market_listings(item_id, status, unit_price, created_at);

CREATE INDEX IF NOT EXISTS idx_market_seller_status
  ON player_market_listings(seller_id, status, created_at);

CREATE TABLE IF NOT EXISTS player_market_transactions (
  transaction_id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  listing_id TEXT NOT NULL REFERENCES player_market_listings(listing_id),
  buyer_id TEXT NOT NULL REFERENCES players(id),
  seller_id TEXT NOT NULL REFERENCES players(id),
  item_id TEXT NOT NULL REFERENCES item_catalog(item_id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price > 0),
  gross_credits INTEGER NOT NULL CHECK (gross_credits > 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (buyer_id <> seller_id)
);

CREATE INDEX IF NOT EXISTS idx_market_transactions_buyer
  ON player_market_transactions(buyer_id, created_at);

CREATE INDEX IF NOT EXISTS idx_market_transactions_seller
  ON player_market_transactions(seller_id, created_at);
