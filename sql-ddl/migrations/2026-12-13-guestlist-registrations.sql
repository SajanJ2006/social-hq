-- SACHIT: Guestlist integration (2026-12-13). Review before running ONCE.
-- This migration is NOT applied by the application. Back up the intended DB.
-- Existing Status codes must be reviewed with the group before using old rows.
-- PROVISIONAL: GUESTLIST.Status 0 = Cancelled, 1 = Registered.
-- EVENT status has its own independent mapping. No status values are backfilled.
-- No columns are added and no attendance or conversion history is removed.

-- 1. Inspect the schema and indexes first:
-- SHOW CREATE TABLE GUESTLIST;
-- SHOW INDEX FROM GUESTLIST;
-- Omit the ALTER if an equivalent unique (Person_id, Event_id) index exists.

-- 2. Preflight: this query MUST return zero rows before adding the constraint.
-- If duplicates exist, stop and resolve which registration/promoter owns the
-- booking with the team. Preserve linked attendance/conversion records; do not
-- automatically delete or reassign registrations to make this migration pass.
SELECT Person_id, Event_id, COUNT(*) AS duplicate_count
FROM GUESTLIST
GROUP BY Person_id, Event_id
HAVING COUNT(*) > 1;

-- 3. Run only after the preflight has passed and the index was inspected.
-- MySQL ALTER TABLE implicitly commits; a transaction cannot undo the change.
ALTER TABLE GUESTLIST
    ADD CONSTRAINT uq_guestlist_person_event UNIQUE (Person_id, Event_id);

-- Verification:
-- SHOW INDEX FROM GUESTLIST;
-- SELECT Entry_id, Person_id, Event_id, Promoter_id, Status FROM GUESTLIST;
