# Spec Delta

## ADDED Requirements

### Requirement: Invitation links follow the tab's current link

An invitation email's sign-in link, while still valid, SHALL take the person to the invited tab at
its current share link, even if the link was regenerated after the email was sent. This SHALL NOT
change how long the sign-in link lasts, and SHALL NOT change where other sign-in links lead.

#### Scenario: Regenerated after the invitation, existing account

- **WHEN** a person with an account follows an unexpired invitation sent before the link changed
- **THEN** they are signed in and land on the tab at its new link

#### Scenario: Regenerated after the invitation, new account

- **WHEN** a person with no account follows such an invitation and finishes signup
- **THEN** they land on the tab at its new link, and see the invitation

#### Scenario: Expired invitation

- **WHEN** a person follows an invitation more than 15 minutes after it was sent
- **THEN** `/signin` says the link expired, and after signing in with the invited address they find
  the invitation on `/tabs`

#### Scenario: Ordinary sign-in link

- **WHEN** a person follows a sign-in link that isn't an invitation and carries a return path
- **THEN** they land on that path
