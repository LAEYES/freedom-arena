-- Server-authoritative artifact equipment and idempotent equip operations.
-- Apply after 008_authoritative_crafting.sql.
CREATE TABLE IF NOT EXISTS player_equipped_artifacts (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  equipment_slot TEXT NOT NULL CHECK(equipment_slot IN ('relic','core','head','weapon','body')),
  item_id TEXT NOT NULL REFERENCES artifact_catalog(item_id),
  equipped_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(player_id,equipment_slot),
  UNIQUE(player_id,item_id)
);

CREATE TABLE IF NOT EXISTS artifact_equip_operations (
  idempotency_key TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES artifact_catalog(item_id),
  equipment_slot TEXT NOT NULL CHECK(equipment_slot IN ('relic','core','head','weapon','body')),
  status TEXT NOT NULL CHECK(status IN ('reserved','processing','completed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_equipped_artifacts_player
  ON player_equipped_artifacts(player_id,equipment_slot);
