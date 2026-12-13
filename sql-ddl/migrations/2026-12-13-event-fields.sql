-- SACHIT: Approved EVENT additions (2026-12-13). Review before running.
-- Run ONCE against the intended existing database after taking a backup.
-- First inspect: SHOW CREATE TABLE `EVENT`; SHOW COLUMNS FROM `EVENT`;
-- If either column already exists, inspect it and omit that ADD COLUMN clause.
-- MySQL ALTER TABLE performs an implicit commit; a transaction cannot undo it.
-- This migration is supplied for review and is NOT run by the application.

ALTER TABLE `EVENT`
    ADD COLUMN Start_time TIME NULL,
    ADD COLUMN status INT NULL;

-- Existing rows intentionally retain NULL for both columns. Do not assign a
-- fabricated time or status. Backfill individual events using verified data.
-- status codes: 0 Canceled, 1 Scheduled, 2 Active, 3 Completed.
-- Event_type codes are PROVISIONAL: 1 Rap, 2 EDM, 3 House, 4 R&B.
-- Existing Event_type values are NOT rewritten by this migration.
-- Capacity stays in VENUE.Capacity; no EVENT capacity column is introduced.
-- If the real database has an event capacity column not present in the repo,
-- discuss its data with the group; this migration does not drop it.

-- Verification (read-only):
-- SELECT Event_id, Event_name, Start_time, status FROM `EVENT` ORDER BY Event_id;
-- SELECT Venue_id, Venue_name, Capacity FROM VENUE ORDER BY Venue_id;
