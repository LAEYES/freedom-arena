-- Authoritative crafting jobs. Apply after migration 007.
CREATE TABLE IF NOT EXISTS player_crafting_jobs (
  job_id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  recipe_id TEXT NOT NULL REFERENCES crafting_recipe_catalog(recipe_id),
  output_item_id TEXT NOT NULL REFERENCES item_catalog(item_id),
  output_quantity INTEGER NOT NULL CHECK(output_quantity > 0),
  profession_xp INTEGER NOT NULL CHECK(profession_xp >= 0),
  status TEXT NOT NULL DEFAULT 'running' CHECK(status IN ('reserved','consuming','running','claiming','completed','cancelled')),
  started_at INTEGER NOT NULL,
  ready_at INTEGER NOT NULL CHECK(ready_at >= started_at),
  completed_at INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_crafting_jobs_player_status
  ON player_crafting_jobs(player_id,status,ready_at);
