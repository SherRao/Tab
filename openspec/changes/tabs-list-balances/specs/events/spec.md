# Spec Delta

## ADDED Requirements

### Requirement: Tabs list shows each tab's total

Each row of the `/tabs` list SHALL show the tab's total: the sum in cents of every receipt's total on the tab, matching the receipts total in the event page header.

#### Scenario: Tab with receipts

- **WHEN** the viewer's tabs include one with receipts of $10.00 and $2.50
- **THEN** its row shows "$12.50 total"

#### Scenario: Owner who isn't a participant

- **WHEN** the viewer owns a tab with a $9.99 receipt but isn't one of its participants
- **THEN** the row shows "$9.99 total" and no balance

### Requirement: Tabs list shows the viewer's balance

When the signed-in viewer is a participant on a tab, its row SHALL show the viewer's net balance as "You owe", "You get back", or "You're settled" with the amount. The amount SHALL equal, to the cent, what the event page's "Your balance" card shows for that viewer, including group shares, rounding remainders, and recorded payments. The words SHALL carry the meaning; color only reinforces it.

#### Scenario: Viewer owes on a tab

- **WHEN** the viewer is on a tab whose only receipt is $10.00 paid by a friend and split evenly among the viewer, the friend, and a guest
- **THEN** the row shows "$10.00 total" and "You owe $3.34", the viewer taking the remainder cent as on the event page (3.34 / 3.33 / 3.33)

#### Scenario: Recorded payment changes the balance

- **WHEN** the viewer paid a $10.00 receipt split evenly three ways and a guest has recorded paying the viewer $2.00
- **THEN** the row shows "You get back $4.66" (1000 − 334 − 200 cents), the same as the event page

#### Scenario: Settled tab

- **WHEN** the viewer is on a tab with no receipts, or whose balance nets to zero
- **THEN** the row shows "You're settled"

#### Scenario: Owner who isn't a participant

- **WHEN** the viewer owns a tab with a $9.99 receipt but isn't one of its participants
- **THEN** the row shows "$9.99 total" and no balance

#### Scenario: Narrow screen

- **WHEN** the list is viewed 390px wide
- **THEN** the date, total, and balance sit below the tab name and nothing overflows the row
