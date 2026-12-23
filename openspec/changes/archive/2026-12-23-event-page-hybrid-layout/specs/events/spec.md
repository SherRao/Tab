# Spec Delta

## MODIFIED Requirements

### Requirement: Tabs list shows the viewer's balance

When the signed-in viewer is a participant on a tab, its row SHALL show the viewer's net balance as "You owe" or "You get back" with the amount, or as "You're settled" when it is zero. The amount SHALL equal, to the cent, the viewer's net balance on the event page, including group shares, rounding remainders, and recorded payments. The words SHALL carry the meaning; color only reinforces it.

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
