# Spec Delta

## REMOVED Requirements

### Requirement: Invite links connect the person to the participant

**Reason**: Following a link is not consent; mail scanners open links.
**Migration**: The link signs the person in and lands on the tab, where they accept.

### Requirement: Signing in with an invited email connects the person to the participant

**Reason**: It put accounts on tabs, and exposed their payment handles, without their agreement.
**Migration**: The invitation waits on the tab and on `/tabs` until accepted. Existing links stay.

## ADDED Requirements

### Requirement: Invitation links lead to the invitation

An invitation email's link SHALL sign the person in, creating an account through the signup step if needed, and take them to the invited tab. Neither following it nor signing in by any other method SHALL link a participant.

#### Scenario: Follow the link

- **WHEN** a person follows an invitation link
- **THEN** they are signed in, land on the tab, see the invitation, and are not yet linked

#### Scenario: Signed in another way

- **WHEN** a person signs in with an invited email address
- **THEN** the participant stays invited

## MODIFIED Requirements

### Requirement: Accepting an invitation keeps the participant's money

Linking an invited participant SHALL leave their item assignments, payments, and balance unchanged. An invitation link SHALL expire like a sign-in link.

#### Scenario: New person joins from an invitation

- **WHEN** a person with no account follows an invitation within 15 minutes, finishes signup, and accepts
- **THEN** the invited participant is linked to their new account, with the same balance as before

#### Scenario: Expired invitation

- **WHEN** a person follows an invitation link more than 15 minutes after it was sent
- **THEN** they are not signed in by it, and `/signin` says the link expired
