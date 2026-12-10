-- Production applied 0013 early (a preview build migrated the shared
-- database) and line_item_shares was then restored by hand so the live code
-- kept working. 0013 is recorded as applied there and won't run again, so drop
-- the table here. On every other database 0013 already dropped it.
DROP TABLE IF EXISTS "line_item_shares" CASCADE;
