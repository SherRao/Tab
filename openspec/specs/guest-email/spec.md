# guest-email Specification

## Purpose
Lets a guest be added to an event with an email address on record, without sending them an invitation. The address is only a note: the guest is linked to an account by an approved claim, like any other guest.

## Requirements

### Requirement: Guest participants may optionally provide an email

The system SHALL allow a guest participant to be created with an optional email address. When provided, the email is stored in the participant record and associated with the event. The email does not trigger an automatic invitation email, and `invitedAt` is left unset.

#### Scenario: Guest with email is stored without sending invitation

- **WHEN** a signed-in user adds a person as a guest with an email address (e.g., "John john@example.com")
- **THEN** the participant is created with mode "guest", the email is stored (lowercased, trimmed), and `invitedAt` is not set
- **AND** no invitation email is sent
- **AND** the participant appears in the event's participant list with a "No account" badge

#### Scenario: Guest without email behaves as before

- **WHEN** a signed-in user adds a person as a guest with only a name (e.g., "John")
- **THEN** the participant is created with mode "guest", no email is stored, and no invitation email is sent
- **AND** the participant appears in the participant list with a "No account" badge

#### Scenario: Guest email is lowercased and trimmed on storage

- **WHEN** a guest is added with email "  John@Example.COM "
- **THEN** the stored email is "john@example.com" (lowercased and trimmed)
- **AND** the participant record reflects the normalized email

#### Scenario: Guest with email is added from the event page without invitation

- **WHEN** a signed-in user adds a person as a guest with an email address from the event page add-control
- **THEN** the participant is created with mode "guest" and the email is stored
- **AND** no invitation email is sent

#### Scenario: Guest with email can be claimed by a signed-in user

- **WHEN** a signed-in user asks to claim a guest that has a stored email
- **AND** the event owner approves the claim
- **THEN** the participant is linked to that user's account
- **AND** the stored email is cleared from the participant record

#### Scenario: Signing in with a guest's email does not link them

- **WHEN** a person signs in with the email stored on a guest
- **THEN** the guest stays unlinked until a claim is approved
