-- Freedom Arena — Hostinger MySQL schema
-- Import into the dedicated MySQL database created in hPanel.
-- UTF-8 / UTC timestamps. Player IDs are server-issued opaque identities.

CREATE TABLE IF NOT EXISTS player_sessions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  player_id CHAR(32) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_player_sessions_token_hash (token_hash),
  KEY idx_player_sessions_player_id (player_id),
  KEY idx_player_sessions_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS player_states (
  player_id CHAR(32) NOT NULL,
  payload JSON NOT NULL,
  revision BIGINT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (player_id),
  KEY idx_player_states_updated_at (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS economy_command_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  player_id CHAR(32) NOT NULL,
  idempotency_key VARCHAR(80) NOT NULL,
  command_type VARCHAR(48) NOT NULL,
  request_hash CHAR(64) NOT NULL,
  result JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_economy_player_idempotency (player_id, idempotency_key),
  KEY idx_economy_command_player_created (player_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
