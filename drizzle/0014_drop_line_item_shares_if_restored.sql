-- Safety net for a database where line_item_shares was restored by hand after
-- an earlier drop that drizzle still counts as applied, so 0013 would not run.
-- Everywhere else 0013 has already dropped the table and this does nothing.
DROP TABLE IF EXISTS "line_item_shares" CASCADE;
