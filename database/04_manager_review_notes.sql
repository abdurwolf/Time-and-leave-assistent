
-- Group 8 - Smart Time & Leave Assistant
-- Sprint 1: Manager review notes migration

-- Adds a field for manager approval or rejection comments.
-- Safe to run on a database that already has these columns.

BEGIN;

ALTER TABLE timesheets
ADD COLUMN IF NOT EXISTS review_comment TEXT;

ALTER TABLE leave_requests
ADD COLUMN IF NOT EXISTS review_comment TEXT;

COMMIT;
