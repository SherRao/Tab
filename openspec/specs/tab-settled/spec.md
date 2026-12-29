# tab-settled Specification

## Purpose
Lets a tab's owner close a tab the group is done with, so its receipts and payments stop changing, and closes tabs nobody is using.

## Requirements

### Requirement: Owner settles and reopens a tab
The settings page SHALL give the event's owner a control to mark the tab settled, and to reopen a settled tab. The server SHALL reject either change from anyone else. Nothing but the owner or auto-settle (below) SHALL settle a tab, and only the owner SHALL reopen one.

#### Scenario: Settle and reopen
- **WHEN** the owner marks a tab settled and later reopens it
- **THEN** the tab is locked in between and editable afterward

#### Scenario: Non-owner request
- **WHEN** a signed-in user who is not the owner sends a request to settle or reopen the tab
- **THEN** the state is unchanged and they see an error saying only the owner can change settings

### Requirement: Settling with unpaid balances warns first
The owner SHALL confirm before a tab is settled. When any balance is not zero, the confirmation SHALL say that the tab still has unpaid balances. Settling SHALL NOT change any balance or record any payment.

#### Scenario: Unpaid balances
- **GIVEN** a 1000-cent receipt paid by A and split evenly among A, B, and C, with no payments
- **WHEN** the owner chooses to settle
- **THEN** the confirmation warns of unpaid balances, and after confirming, balances still show A +666, B -333, and C -333 cents

#### Scenario: Everyone even
- **WHEN** every balance is zero and the owner chooses to settle
- **THEN** the confirmation has no unpaid-balance warning

#### Scenario: Cancel
- **WHEN** the owner dismisses the confirmation
- **THEN** the tab is not settled

### Requirement: A settled tab is locked
On a settled tab the server SHALL refuse, for every user including the owner: adding, editing, or deleting a receipt; scanning a receipt; recording, editing, or deleting a payment; adding people; creating, editing, or deleting a group; and changing the currency. The page SHALL NOT offer these controls, and the add and edit receipt pages SHALL send the visitor to the event page.

#### Scenario: Request sent from an already open editor
- **GIVEN** a participant has the receipt editor open
- **WHEN** the owner settles the tab and the participant then saves
- **THEN** nothing is saved and the participant is told the tab is settled

#### Scenario: Payment edit
- **WHEN** the payer of a 1000-cent payment tries to change it to 500 cents on a settled tab
- **THEN** the payment stays 1000 cents and they are told the tab is settled

#### Scenario: Adding a person
- **WHEN** someone on a settled tab sends a request to add a person
- **THEN** nobody is added

#### Scenario: Reopened
- **WHEN** the owner reopens the tab
- **THEN** the same people can make the same changes as before it was settled

### Requirement: Some things still work on a settled tab
A settled tab SHALL stay viewable through its link. The owner SHALL still be able to change its name, date, description, and simplified payments, transfer it, and delete it. Claims SHALL still be decided, and invitations accepted or declined.

#### Scenario: Settings saved
- **WHEN** the owner renames a settled tab and saves without changing the currency
- **THEN** the new name is saved and the tab stays settled

#### Scenario: Claim approved
- **WHEN** the owner approves a claim on a guest of a settled tab
- **THEN** the account is linked and no balance changes

### Requirement: A settled tab suggests nothing
On a settled tab the system SHALL NOT show suggested transfers, payment handles, "Mark as paid", or a prompt to add a payment handle, to any viewer. It SHALL NOT claim a viewer with a non-zero balance is even. Balances and payment history SHALL stay visible.

#### Scenario: Debtor on a settled tab
- **WHEN** a viewer whose balance is -333 cents opens a settled tab
- **THEN** they see the tab is settled and that balance, with no transfer, handle, or payment control

#### Scenario: Signed-out viewer
- **WHEN** a signed-out viewer opens a settled tab
- **THEN** they see the Settled tag, the receipts, and the balances

### Requirement: Settling ends draft
Settling a draft SHALL also end draft, and a settled tab SHALL NOT be moved to draft. Reopening SHALL give a ready tab. Settling SHALL mark the tab's "ready to settle up" notifications read.

#### Scenario: Settle a draft
- **WHEN** the owner settles a draft and later reopens it
- **THEN** the tab is ready, with suggested transfers, and not a draft

### Requirement: Settled tabs are tagged
The event page and the `/tabs` list SHALL tag a settled tab "Settled". The `/tabs` row SHALL keep showing the total and the viewer's balance.

#### Scenario: Tabs list
- **WHEN** a participant opens `/tabs` after the owner settles a tab
- **THEN** that tab's row shows "Settled"

### Requirement: Changes restart the auto-settle clock
A tab's clock SHALL restart on any change to its receipts, payments, people, groups, claims, or settings, including linking an account to a person, moving in or out of draft, transferring, and reopening. Viewing or scanning a receipt without saving SHALL NOT restart it.

#### Scenario: Edit late in the period
- **WHEN** a receipt is edited on a tab unchanged for 29 days
- **THEN** the tab does not settle the next day

#### Scenario: Reopened
- **WHEN** the owner reopens an even tab
- **THEN** it does not settle itself again until 7 more days pass unchanged

### Requirement: An even tab settles after 7 days
The system SHALL settle a tab that has at least one receipt, has every balance at zero, and has not changed for 7 days. It SHALL send no warning.

#### Scenario: Paid up
- **GIVEN** a 1000-cent receipt paid by A and split evenly among A, B, and C, then payments of 333 cents each from B and C leaving every balance at zero
- **WHEN** 7 days pass with no change
- **THEN** the tab is settled

#### Scenario: One cent outstanding
- **GIVEN** the same receipt with payments of 333 cents from B and 332 cents from C
- **WHEN** 7 days pass with no change
- **THEN** the tab is not settled

### Requirement: An idle tab settles after 30 days
The system SHALL settle any other tab that has not changed for 30 days, including drafts.

#### Scenario: Empty tab
- **WHEN** a tab with no receipts or payments is unchanged for 30 days
- **THEN** it is settled without a warning

### Requirement: The owner is warned before unpaid balances lock
When a tab has a non-zero balance, the system SHALL notify its owner, in the app and by email as their Payments settings allow, once it has been unchanged for 27 days, and SHALL NOT settle it until at least 3 days after that warning. A change after the warning SHALL cancel it. Settings that turn the warning off SHALL NOT stop the tab from settling.

#### Scenario: Warned then settled
- **WHEN** an unpaid tab is unchanged for 27 days and then for 3 more
- **THEN** the owner is warned once, and the tab settles with its balances unchanged

#### Scenario: Activity after the warning
- **WHEN** someone adds a payment the day after the warning and a balance stays unpaid
- **THEN** the tab stays open, and the owner is warned again after another 27 unchanged days

#### Scenario: Already stale
- **WHEN** an unpaid tab is already 60 days unchanged when this feature is first run
- **THEN** the owner is warned, and the tab settles no sooner than 3 days later

### Requirement: Tabs without an owner stay open
The system SHALL NOT auto-settle a tab that has no owner, since nobody could reopen it.

#### Scenario: Ownerless tab
- **WHEN** a tab with no owner is unchanged for 30 days
- **THEN** it is not settled

### Requirement: Existing tabs start from their history
For a tab that existed before this feature, the clock SHALL start at the latest of its creation and the times a receipt, payment, or person was last added.

#### Scenario: Old even tab
- **WHEN** an even tab with a receipt, with nothing added for 40 days, meets the first run
- **THEN** it is settled

### Requirement: Only the scheduled call can auto-settle
Auto-settling SHALL run daily in production through a call authorized by a secret. A request without the secret, or on a preview deployment, SHALL change nothing. Repeating the call SHALL NOT warn or settle twice.

#### Scenario: Wrong secret
- **WHEN** the call arrives with a wrong secret
- **THEN** it is refused and no tab changes
