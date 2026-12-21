-- Existing active time cannot be reconstructed reliably. Start a new segment
-- at migration time, preserving elapsedSeconds without double-counting.
ALTER TABLE "FocusSession" ADD COLUMN "activeSince" TIMESTAMP(3);
UPDATE "FocusSession" SET "activeSince" = CURRENT_TIMESTAMP WHERE "status" = 'ACTIVE';
