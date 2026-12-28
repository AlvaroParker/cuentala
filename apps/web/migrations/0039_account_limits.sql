-- Hourly limits for actions that send email, store files or reveal whether an address is taken.
--
-- The list of limited operations now lives only in the application. The table is rebuilt because
-- SQLite cannot drop a CHECK. The previous application version writes the same columns, so it keeps
-- working between this migration and the next deployment, and after a rollback.
CREATE TABLE account_rate_limits_next (
  operation TEXT NOT NULL CHECK (length(operation) BETWEEN 1 AND 40),
  key_hash TEXT NOT NULL,
  attempt_count INTEGER NOT NULL CHECK (attempt_count >= 0),
  window_started_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (operation, key_hash)
);

INSERT INTO account_rate_limits_next
SELECT operation, key_hash, attempt_count, window_started_at, updated_at FROM account_rate_limits;

DROP TABLE account_rate_limits;

ALTER TABLE account_rate_limits_next RENAME TO account_rate_limits;

CREATE INDEX idx_account_rate_limits_cleanup ON account_rate_limits(updated_at);
