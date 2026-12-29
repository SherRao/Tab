# Spec Delta

## ADDED Requirements

### Requirement: Owner regenerates the share link

The owner SHALL be able to replace a tab's share link with a new unguessable one, generated as at
creation. The old link SHALL stop working for everyone at once, exactly like a link that never
existed, and no past link SHALL ever open the tab again.

#### Scenario: New link works

- **WHEN** the owner regenerates the link of "Ski Trip" and anyone opens the new link
- **THEN** they see "Ski Trip" with the same people, receipts, payments, and balances as before

#### Scenario: Old link is rejected

- **WHEN** anyone, the owner included, opens the old link or a page under it
- **THEN** the not-found page is shown

#### Scenario: Write through the old link

- **WHEN** someone on the tab submits a change from a page loaded with the old link
- **THEN** nothing changes

#### Scenario: Page left open on the old link

- **WHEN** a viewer has the tab open at the old link while the owner regenerates it
- **THEN** that page changes to the not-found page at its next check

#### Scenario: Link already sent

- **WHEN** someone follows the old link from a message or notification email sent before the change
- **THEN** the not-found page is shown

### Requirement: Only the owner regenerates the share link

Regenerating SHALL need a signed-in session and SHALL be allowed to the tab's owner only, even when
the request is sent directly. Being on the tab SHALL NOT be enough.

#### Scenario: Participant who isn't the owner

- **WHEN** a signed-in account linked to a participant, but not the owner, submits a regenerate
- **THEN** the link is unchanged and they are told only the owner can change this setting

#### Scenario: Signed-out request

- **WHEN** a regenerate request arrives with no session
- **THEN** the link is unchanged and the visitor is sent to sign in

#### Scenario: Previous owner

- **WHEN** an owner who has handed the tab over submits a regenerate
- **THEN** the link is unchanged

### Requirement: Regenerating changes only the link

Regenerating SHALL keep everything on the tab, its people, and its draft or settled state. It SHALL
be allowed on draft and settled tabs, as it moves no money, and SHALL count as a change to the tab
for automatic settling.

#### Scenario: Settled tab

- **WHEN** the owner regenerates the link of a settled tab
- **THEN** the link is replaced and the tab stays settled

#### Scenario: Draft tab

- **WHEN** the owner regenerates the link of a draft tab
- **THEN** the link is replaced and the tab stays in draft

#### Scenario: Auto-settle clock

- **WHEN** the owner regenerates the link of a tab last changed 60 days ago
- **THEN** the tab's automatic settling counts from now

#### Scenario: People on the tab

- **WHEN** an account linked to a participant opens `/tabs` after the link was regenerated
- **THEN** the tab is still listed, and its row opens the new link

#### Scenario: Unanswered invitation

- **WHEN** an invited account opens `/tabs` after the link was regenerated
- **THEN** the invitation is still listed, and opens the new link

#### Scenario: Earlier in-app notification

- **WHEN** a person opens an in-app notification about the tab, created before the link changed
- **THEN** they land on the tab at its new link
