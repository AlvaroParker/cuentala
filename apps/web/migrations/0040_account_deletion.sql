-- Lets people delete their own account, and with it any household nobody else can open.
--
-- An account that is deleted keeps an empty row, because the shared records of a household that
-- continues still refer to it. Everything here is additive. The previous application version treats
-- a deleted account as a disabled one, so it keeps working before the next deployment and after a
-- rollback.
ALTER TABLE app_users ADD COLUMN deleted_at TEXT;

-- The published version of the privacy policy and terms this person accepted when creating the
-- account. Both stay empty for accounts created before those pages existed.
ALTER TABLE app_users ADD COLUMN accepted_terms_version TEXT;

ALTER TABLE app_users ADD COLUMN accepted_terms_at TEXT;

-- Files whose records are gone. A row stays until storage confirms the file was deleted, so a failed
-- request is retried by the daily maintenance.
CREATE TABLE file_deletions (
  object_key TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);

-- The households being erased by the current transaction. It is empty outside of one: the same batch
-- that fills it deletes the household and clears it. The triggers below allow a deletion only then.
CREATE TABLE household_erasures (
  household_id TEXT PRIMARY KEY
);

DROP TRIGGER settlements_no_delete;

CREATE TRIGGER settlements_no_delete BEFORE DELETE ON settlements
WHEN OLD.household_id NOT IN (SELECT household_id FROM household_erasures)
BEGIN
  SELECT RAISE(ABORT, 'settlement terms cannot change');
END;

DROP TRIGGER settlement_participants_no_delete;

CREATE TRIGGER settlement_participants_no_delete BEFORE DELETE ON settlement_participants
WHEN NOT EXISTS (
  SELECT 1 FROM settlements s JOIN household_erasures x ON x.household_id = s.household_id
  WHERE s.id = OLD.settlement_id
)
BEGIN
  SELECT RAISE(ABORT, 'settlement terms cannot change');
END;

DROP TRIGGER settlement_lines_no_delete;

CREATE TRIGGER settlement_lines_no_delete BEFORE DELETE ON settlement_lines
WHEN NOT EXISTS (
  SELECT 1 FROM settlements s JOIN household_erasures x ON x.household_id = s.household_id
  WHERE s.id = OLD.settlement_id
)
BEGIN
  SELECT RAISE(ABORT, 'settlement terms cannot change');
END;

DROP TRIGGER redirect_no_delete;

CREATE TRIGGER redirect_no_delete BEFORE DELETE ON settlement_redirects
WHEN NOT EXISTS (
  SELECT 1 FROM settlements s JOIN household_erasures x ON x.household_id = s.household_id
  WHERE s.id = OLD.settlement_id
)
BEGIN
  SELECT RAISE(ABORT, 'settlement_invalid');
END;

DROP TRIGGER departure_charge_parts_no_delete;

CREATE TRIGGER departure_charge_parts_no_delete BEFORE DELETE ON departure_charge_parts
WHEN NOT EXISTS (
  SELECT 1 FROM departure_charges c JOIN departures d ON d.id = c.departure_id
  JOIN household_erasures x ON x.household_id = d.household_id
  WHERE c.id = OLD.charge_id
)
BEGIN
  SELECT RAISE(ABORT, 'proposed terms cannot change');
END;

DROP TRIGGER departure_charges_no_delete;

CREATE TRIGGER departure_charges_no_delete BEFORE DELETE ON departure_charges
WHEN NOT EXISTS (
  SELECT 1 FROM departures d JOIN household_erasures x ON x.household_id = d.household_id
  WHERE d.id = OLD.departure_id
)
BEGIN
  SELECT RAISE(ABORT, 'proposals are never deleted');
END;

DROP TRIGGER departure_events_no_delete;

CREATE TRIGGER departure_events_no_delete BEFORE DELETE ON departure_events
WHEN NOT EXISTS (
  SELECT 1 FROM departures d JOIN household_erasures x ON x.household_id = d.household_id
  WHERE d.id = OLD.departure_id
)
BEGIN
  SELECT RAISE(ABORT, 'departure history cannot change');
END;

DROP TRIGGER departure_statements_no_delete;

CREATE TRIGGER departure_statements_no_delete BEFORE DELETE ON departure_statements
WHEN NOT EXISTS (
  SELECT 1 FROM departures d JOIN household_erasures x ON x.household_id = d.household_id
  WHERE d.id = OLD.departure_id
)
BEGIN
  SELECT RAISE(ABORT, 'final statements cannot change');
END;
