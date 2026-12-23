# Spec Delta

## MODIFIED Requirements

### Requirement: Purchase dates never affect money

Setting, changing, or clearing a purchase date or time SHALL NOT change any balance, share, or suggested payment, even when it reorders receipts.

#### Scenario: Reordering keeps the remainder cents

- **WHEN** a tab with Alice, Bob, and Carol, added in that order, has two equal "As a total" receipts of 1000 cents and 500 cents, both paid by Alice, and the second is dated before the first
- **THEN** Alice, Bob, and Carol each consume 500 cents (334 + 166, 333 + 167, 333 + 167), and the suggested payments to Alice are still 500 from Bob and 500 from Carol
