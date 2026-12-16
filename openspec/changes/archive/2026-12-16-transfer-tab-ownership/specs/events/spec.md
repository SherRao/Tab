# Spec Delta

## MODIFIED Requirements

### Requirement: Event ownership

Every event SHALL have one owner: the account that created it, or the account the tab was later handed to. The `/tabs` page SHALL list the events the viewer owns, and separately the ones they are on but don't own, each linking to its event page.

#### Scenario: Creator becomes owner

- **WHEN** a signed-in user creates an event
- **THEN** their account is its owner

#### Scenario: Owned and shared tabs

- **WHEN** a user who owns "Ski Trip" and is a participant on a friend's "Dinner" opens `/tabs`
- **THEN** "Ski Trip" is listed under the tabs they own and "Dinner" under the tabs they're on

#### Scenario: Signed-out visitor opens the list

- **WHEN** a signed-out visitor opens `/tabs`
- **THEN** they are sent to sign in and returned to `/tabs` afterward

#### Scenario: Handed-over tab moves to the new owner's list

- **WHEN** the owner of "Ski Trip" hands it to a participant linked to another account, and that account opens `/tabs`
- **THEN** "Ski Trip" is listed under the tabs that account owns, and the previous owner sees it under the tabs they're on

## ADDED Requirements

### Requirement: Ownership transfer

The owner SHALL be able to transfer the event's ownership to another participant linked to a signed-in account. The transfer SHALL take effect immediately and SHALL NOT need the new owner's acceptance. Only the current owner SHALL transfer.

#### Scenario: Owner hands the tab to a linked participant

- **WHEN** the owner of "Ski Trip" transfers ownership to a participant linked to Sam's account
- **THEN** Sam's account becomes the event's owner immediately, and the previous owner is still a participant on the tab

#### Scenario: Previous owner loses owner-only actions

- **WHEN** the previous owner opens "Ski Trip" after the transfer
- **THEN** they no longer see the Settings control, and their settings, delete, and claim-approval requests are refused with an error saying only the owner can do that

#### Scenario: Previous owner keeps participant rights

- **WHEN** the previous owner adds an expense after the transfer
- **THEN** the expense is saved, because they are still linked to a participant on the tab

#### Scenario: Only linked participants are eligible

- **WHEN** the owner is offered the people they can hand the tab to
- **THEN** the current owner is excluded, and a guest or an invited participant with no linked account is excluded too

#### Scenario: Guest is not eligible

- **WHEN** the owner submits a transfer to a guest participant with no linked account
- **THEN** nothing changes and the owner sees an error saying the tab can only go to someone with an account on it

#### Scenario: Invited participant is not eligible

- **WHEN** the owner submits a transfer to a participant who has been invited but has not signed in
- **THEN** nothing changes and the owner sees the same error

#### Scenario: Non-owner cannot transfer

- **WHEN** a signed-in participant who is not the owner submits a transfer for the event
- **THEN** nothing changes and they see an error saying only the owner can do that

#### Scenario: Transfer to the current owner

- **WHEN** the owner submits a transfer naming their own participant
- **THEN** nothing changes

#### Scenario: Signed-out request

- **WHEN** a transfer request arrives with no session
- **THEN** nothing changes and the visitor is sent to sign in
