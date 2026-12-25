-- An itemized receipt's total-level shares now split what its lines, tax, and
-- tip leave of the total. Until now the ledger ignored them, so any that exist
-- are leftovers of older saves and would start to move balances. Remove them;
-- a leftover without shares stays in proportion to what each person had.
DELETE FROM "expense_shares" es
USING "expenses" e
WHERE es."expense_id" = e."id"
  AND e."split_mode" = 'itemized'
  AND es."line_item_id" IS NULL;
