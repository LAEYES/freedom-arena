-- Deterministic per-zone resource provisioning ledger.
-- Instance rows are inserted in the same D1 batch as this marker.
CREATE TABLE IF NOT EXISTS world_resource_zone_provisioning (
  zone_id TEXT PRIMARY KEY,
  generator_version INTEGER NOT NULL CHECK(generator_version > 0),
  instance_count INTEGER NOT NULL CHECK(instance_count >= 0),
  provisioned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
