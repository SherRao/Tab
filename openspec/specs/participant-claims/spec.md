# participant-claims Specification

## Purpose
Lets a signed-in person who isn't on a tab yet ask to become one of its guests, with the tab's owner deciding.

## Requirements

### Requirement: Claiming a guest asks for confirmation

The Balances list SHALL offer a signed-in viewer who is not on the tab, and has no pending claim there, a way to claim every guest whose claim by that viewer hasn't been denied. Choosing one SHALL open a dialog that names the guest and explains that approval makes the guest's balance, receipts, and payments the viewer's. No request SHALL be sent until the viewer confirms.

A signed-out viewer SHALL see the same claim control on every guest. Choosing it SHALL take them to sign in (by email link or Google, signing up if they're new) and bring them back to the tab with that guest's confirmation dialog open, if they may still claim the guest.

#### Scenario: Viewer confirms

- **WHEN** the viewer chooses to claim "Dana" and confirms
- **THEN** a claim request for Dana is sent to the tab's owner and Dana's row says it is waiting for the owner

#### Scenario: Signed-out viewer claims

- **WHEN** a signed-out viewer chooses to claim "Dana" and signs in
- **THEN** they return to the tab with the dialog to claim Dana open, and no request is sent until they confirm

#### Scenario: Viewer backs out

- **WHEN** the viewer chooses to claim "Dana" and cancels, presses Escape, or clicks outside the dialog
- **THEN** the dialog closes and no claim request is sent

### Requirement: One claim per person on a tab

A person SHALL have at most one pending claim on a tab, and someone already on the tab SHALL NOT claim a guest. The server SHALL enforce both, including for simultaneous requests. Claims on other tabs, and claims on a guest since linked to another account, SHALL NOT count.

#### Scenario: Pending claim hides the others

- **WHEN** a viewer with a pending claim on Dana views the tab
- **THEN** no other guest can be claimed

#### Scenario: Second claim from a stale page

- **WHEN** a person with a pending claim on Dana submits a claim on Milo
- **THEN** no claim on Milo is created and the event page says they already asked to claim someone

#### Scenario: Guest goes to someone else

- **WHEN** two people claim Dana and the owner approves one of them
- **THEN** the other can claim a different guest

#### Scenario: Denied claim

- **WHEN** the owner denies a person's claim on Dana
- **THEN** Dana's row tells that person the claim was turned down, and they can claim a different guest

### Requirement: The owner decides claims

The event page SHALL show the owner each pending claim with the requester's username and the guest's name, and let them approve or deny it. Approving SHALL link the requester's account to the guest, leaving the guest's item assignments, payments, and balance unchanged. Denying SHALL leave the guest as they were. Nobody else SHALL be shown this list or be able to decide a claim.

#### Scenario: Owner approves

- **WHEN** the owner approves @sam's claim on the guest "Dana", whose balance is −1250 cents
- **THEN** Dana's row shows Sam's display name and picture, and the balance is still −1250 cents

#### Scenario: Owner denies

- **WHEN** the owner denies @sam's claim on "Dana"
- **THEN** Dana stays a guest and Sam is not linked to anyone on the tab

#### Scenario: Someone else tries to decide

- **WHEN** a signed-in user who is not the owner submits a decision on a claim
- **THEN** nothing changes and they see an error saying only the owner can decide claims

#### Scenario: Requester joined in the meantime

- **WHEN** the owner approves a claim from someone who has since been linked to another participant on the tab
- **THEN** the guest stays unlinked and the owner sees an error
