# Spec Delta

## MODIFIED Requirements

### Requirement: Claiming a guest asks for confirmation

The Balances list SHALL offer a signed-in viewer who is not on the tab, and has no pending claim or invitation there, a way to claim every guest whose claim by that viewer hasn't been denied. Choosing one SHALL open a dialog that names the guest and explains that approval makes the guest's balance, receipts, and payments the viewer's. No request SHALL be sent until the viewer confirms.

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

## ADDED Requirements

### Requirement: Invitations and claims don't overlap

A viewer with a pending invitation on a tab SHALL NOT be offered a guest to claim there until they answer it. A claim on an invited participant SHALL be refused, both when requested and when approved.

#### Scenario: Invited viewer

- **WHEN** a viewer with a pending invitation opens a tab that also has guests
- **THEN** no guest offers a claim

#### Scenario: Claiming an invited person

- **WHEN** a request claims a participant who is invited
- **THEN** no claim is created and the page says that person can't be claimed

#### Scenario: Old claim on an invited person

- **WHEN** the owner approves a claim left pending on an invited participant
- **THEN** nothing is linked and the page says that person can't be claimed
