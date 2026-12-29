# Spec Delta

## MODIFIED Requirements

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

- **WHEN** the owner submits a transfer to a participant who has been invited but has not accepted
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

## REMOVED Requirements

### Requirement: A failed invite link is reported

**Reason**: Signing in no longer links anyone, so it can't fail to.
**Migration**: A refused acceptance is explained on the tab (see `participants`).
