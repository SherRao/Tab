-- Backfill item-level expense_shares for itemized expenses that have none, so
-- expense_shares is the one record of line-item assignments. Two shapes need it:
-- expenses saved before expense_shares existed (no rows at all), and expenses
-- saved while item shares were mis-scoped to the whole expense (total-level rows
-- only, which the itemized ledger never used). The weight rule matches
-- buildItemShares in src/lib/item-shares.ts, including its double-precision
-- Math.round. A third statement fills in the new quantity column on per-unit
-- rows saved since 0002, so the editor can show their units again. Re-running
-- the file changes nothing.

-- Stray total-level rows on itemized expenses that have no item-level rows.
DELETE FROM "expense_shares" es
USING "expenses" e
WHERE es."expense_id" = e."id"
  AND e."split_mode" = 'itemized'
  AND es."line_item_id" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM "expense_shares" s
    WHERE s."expense_id" = e."id" AND s."line_item_id" IS NOT NULL
  );
--> statement-breakpoint

-- One item-level row per recorded assignee. A line with a quantity whose
-- assignees' units sum above zero splits by units (percent in basis points,
-- rounded, keeping the units); any other line splits equally with no units.
-- Units are capped at the line's quantity, as the editor and save actions do,
-- so a malformed old row can't overflow the weight.
INSERT INTO "expense_shares"
  ("expense_id", "participant_id", "line_item_id", "weight_type", "weight_value", "quantity", "created_at")
SELECT
  li."expense_id",
  lis."participant_id",
  li."id",
  CASE WHEN li."quantity" > 0 AND t."assigned" > 0 THEN 'percent' ELSE 'equal' END,
  CASE
    WHEN li."quantity" > 0 AND t."assigned" > 0
      THEN floor(LEAST(lis."quantity", li."quantity")::double precision / li."quantity" * 10000 + 0.5)::integer
    ELSE 10000
  END,
  CASE WHEN li."quantity" > 0 AND t."assigned" > 0 THEN LEAST(lis."quantity", li."quantity") ELSE NULL END,
  now()
FROM "line_item_shares" lis
JOIN "line_items" li ON li."id" = lis."line_item_id"
JOIN "expenses" e ON e."id" = li."expense_id"
JOIN (
  SELECT "line_item_id", sum("quantity") AS "assigned"
  FROM "line_item_shares"
  GROUP BY "line_item_id"
) t ON t."line_item_id" = li."id"
WHERE e."split_mode" = 'itemized'
  AND NOT EXISTS (
    SELECT 1 FROM "expense_shares" s
    WHERE s."expense_id" = e."id" AND s."line_item_id" IS NOT NULL
  )
ORDER BY li."id", lis."participant_id";
--> statement-breakpoint

-- Per-unit rows saved since 0002 carry their split as a percent weight with no
-- units. Recover each assignee's units from that weight: the weight was
-- round(units / quantity * 10000), so round(weight * quantity / 10000) gives
-- the units back exactly for any quantity under 10000, and 0 for a 0% row.
-- Rows with a weight above 100% didn't come from a unit split; skipping them
-- also keeps the result within the line's quantity, so it can't overflow.
UPDATE "expense_shares" es
SET "quantity" = round(es."weight_value"::numeric * li."quantity" / 10000)::integer
FROM "line_items" li
WHERE es."line_item_id" = li."id"
  AND li."quantity" > 0
  AND es."weight_type" = 'percent'
  AND es."weight_value" BETWEEN 0 AND 10000
  AND es."participant_id" IS NOT NULL
  AND es."quantity" IS NULL;
