# Spec Delta

## MODIFIED Requirements

### Requirement: Participant states

Each participant SHALL be in exactly one state: linked to an account, invited (an account or email address that has not accepted yet), or guest. A linked participant SHALL show their account's current display name everywhere on the tab; the others SHALL show the name they were added with. The people list SHALL label invited participants "Invited" and guests "No account".

#### Scenario: Display name changes

- **WHEN** a linked participant changes their account's display name
- **THEN** every tab they are on shows the new name

#### Scenario: Guest with an email

- **WHEN** a guest was added with an email address but no invitation
- **THEN** they are a guest, not invited (see the `guest-email` capability)

#### Scenario: Invited account

- **WHEN** an account has been added to a tab and has not accepted
- **THEN** its participant is labeled "Invited" and shows the display name it had when added

### Requirement: Adding people through one search box

A signed-in user SHALL add people, when creating a tab or on the page of a tab they may write to (see "Access tiers" in `events`), by typing into one box and picking suggestions. Suggestions SHALL include matching accounts, inviting the typed text when it is an email address, and adding it as a guest. Typed text SHALL NOT be tied to an account unless the user picks that account.

#### Scenario: Pick an account

- **WHEN** a user types part of a username, picks an account, and confirms
- **THEN** an invited participant for that account is added

#### Scenario: Text that matches an account

- **WHEN** a user types an existing account's username and picks the option to add it without an account
- **THEN** a guest with that name is added and the account is not invited

#### Scenario: Account already on the tab

- **WHEN** a matching account is already linked or invited on the tab
- **THEN** the suggestion says it is already added and can't be picked

#### Scenario: Signed-out viewer

- **WHEN** a signed-out visitor views a tab
- **THEN** they are told to sign in to add people and get no search box

### Requirement: No duplicates on a tab

An account SHALL be on at most one participant of a tab, linked or invited (by account or by its email), and an email address SHALL be on at most one participant waiting to be linked. Adding someone who breaks either rule, or with an invalid email, SHALL be rejected with a message, adding nobody. Creating a tab with such a person SHALL create no tab.

#### Scenario: Account added twice

- **WHEN** a request adds an account that is already linked or invited on the tab
- **THEN** nobody is added and the tab page says the account is already there

#### Scenario: Account and its email

- **WHEN** an account is invited on a tab and a request then invites its email address, or the reverse
- **THEN** nobody is added and the tab page says that person is already there

#### Scenario: Email used twice

- **WHEN** a user invites an email address that an invited participant or guest on the tab already has
- **THEN** nobody is added and the tab page says that email is already invited

#### Scenario: Invalid email

- **WHEN** a request adds a person with a malformed email address
- **THEN** nobody is added and the tab page asks for a valid one

#### Scenario: Same email twice while creating a tab

- **WHEN** a user creates a tab with the same email address entered for two people
- **THEN** no tab is created and they return to `/create` with an error

## ADDED Requirements

### Requirement: Joining retires other invitations

When an account is linked on a tab, by accepting or by an approved claim, its other invitations on that tab SHALL become guests, keeping their names and money.

#### Scenario: Approved claim with an invitation outstanding

- **WHEN** Sam's claim on guest "B" is approved while Sam also has an invitation as "A"
- **THEN** Sam is linked as "B", and "A" is a guest with the same balance

#### Scenario: Two invitations accepted at once

- **WHEN** two requests accept two different invitations of one account on a tab
- **THEN** one participant is linked, and the other request is told the account is already in the tab

### Requirement: An account joins a tab only by its own action

The system SHALL link an account to a participant only when that account creates the tab, accepts an invitation, or has asked to claim a guest and been approved. No action by another person, and no sign-in or page view, SHALL link it. A pending invitee SHALL get no write access.

#### Scenario: Added by someone else

- **WHEN** Maya adds Sam's account to a tab
- **THEN** Sam is invited, the tab is not in Sam's list of tabs, and Sam can't change it

#### Scenario: Creator

- **WHEN** Maya creates a tab
- **THEN** Maya is linked to it at once

#### Scenario: Money before accepting

- **WHEN** a 1001-cent item is assigned to invited Sam and linked Maya, entered in that order
- **THEN** each consumes 500 or 501 cents exactly as two linked participants would, the two totalling 1001

### Requirement: An invitee accepts or declines on the tab

A signed-in user whose account, or account email, is invited on a tab SHALL see on that tab an invitation to accept or decline, saying that people who owe them there can see their payment handles. Accepting SHALL link the account and leave items, payments, and balance unchanged. Declining SHALL leave a guest with the same name and money, with no email.

#### Scenario: Accept

- **WHEN** Sam, whose invited participant owes 1250 cents, presses accept
- **THEN** Sam is linked, can make changes, and still owes 1250 cents

#### Scenario: Decline

- **WHEN** Sam declines
- **THEN** the participant is a guest, keeps the 1250 cents owed, and Sam has no invitation there

#### Scenario: Someone else's invitation

- **WHEN** a request accepts or declines an invitation for another account and email
- **THEN** nothing changes

#### Scenario: Already on the tab

- **WHEN** a person already linked on the tab accepts an email invitation for another participant
- **THEN** nothing is linked and the page says their account is already in the tab

### Requirement: Pending invitations are listed

The `/tabs` page SHALL list every tab where the viewer's account or account email has a pending invitation, by name and with a link to the tab. It SHALL NOT show amounts for them. With none, the list SHALL NOT appear.

#### Scenario: Notifications off

- **WHEN** Sam, with notifications for being added turned off, is invited to "Tofino weekend" and opens `/tabs`
- **THEN** "Tofino weekend" is listed as an invitation
