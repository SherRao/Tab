# participants Specification

## Purpose

Defines who can be on a tab (people with accounts, people invited by email, and guests known only by name) and how people on the tab add them.

## Requirements

### Requirement: Participant states

Each participant SHALL be in exactly one state: linked to an account, invited (added by email address and not yet joined), or guest (no account). A linked participant SHALL show their account's current display name everywhere on the tab; the others SHALL show the name they were added with. The people list SHALL label invited participants "Invited" and guests "No account".

#### Scenario: Display name changes

- **WHEN** a linked participant changes their account's display name
- **THEN** every tab they are on shows the new name

#### Scenario: Guest with an email

- **WHEN** a guest was added with an email address but no invitation
- **THEN** they are a guest, not invited (see the `guest-email` capability)

### Requirement: Every state counts the same in the ledger

Anyone on a tab, whatever their state, SHALL be able to pay, be assigned items, join groups, and send or receive payments, with the same math. Who may record a payment for whom is covered by the `payments` capability.

#### Scenario: Guest in a split

- **WHEN** a $10.00 item is assigned to a guest and a linked participant
- **THEN** each consumes 500 cents

### Requirement: Adding people through one search box

A signed-in user SHALL add people, when creating a tab or on the page of a tab they may write to (see "Access tiers" in `events`), by typing into one box and picking a suggestion. Suggestions SHALL include matching accounts, inviting the typed text when it is an email address, and adding it as a guest. Typed text SHALL NOT be linked to an account unless the user picks that account.

#### Scenario: Pick an account

- **WHEN** a user types part of a username and picks an account from the suggestions
- **THEN** a participant linked to that account is added

#### Scenario: Text that matches an account

- **WHEN** a user types an existing account's username and picks the option to add it without an account
- **THEN** a guest with that name is added and the account is not linked

#### Scenario: Account already on the tab

- **WHEN** a matching account is already on the tab
- **THEN** the suggestion says it is already added and can't be picked

#### Scenario: Signed-out viewer

- **WHEN** a signed-out visitor views a tab
- **THEN** they are told to sign in to add people and get no search box

### Requirement: Account search protects emails

Account search SHALL be available only to signed-in users. It SHALL match part of a username or a whole email address, need at least two characters, and return only each account's username, display name, and picture choice along with its id. It SHALL NOT return the searcher's own account or any email address.

#### Scenario: Part of an email

- **WHEN** a signed-in user searches for part of another user's email address that isn't in their username
- **THEN** that account is not returned

#### Scenario: Whole email

- **WHEN** a signed-in user searches for another user's full email address
- **THEN** that account is returned, without its email

#### Scenario: Signed-out request

- **WHEN** a search request arrives with no session
- **THEN** it is refused and returns no accounts

### Requirement: Inviting people by email

Adding someone by email SHALL create an invited participant immediately and email them a link to join the tab. The part of the address before the @ SHALL be their name on the tab. The link works as the `authentication` capability describes. The email SHALL also include the tab's ordinary link, which keeps working after the invitation expires.

#### Scenario: Usable right away

- **WHEN** a user invites dana@example.com
- **THEN** "Dana" appears on the tab as invited, and can be picked as a payer or assignee before joining

#### Scenario: Email can't be sent

- **WHEN** the invitation email is rejected by the email provider
- **THEN** the participant is still added, and the tab page says the email couldn't be sent and to share the tab's link instead

### Requirement: No duplicates on a tab

An account SHALL be linked to at most one participant on a tab, and an email address SHALL be on at most one participant waiting to be linked. Adding someone who breaks either rule, or with an invalid email, SHALL be rejected with a message, adding nobody. Creating a tab with such a person SHALL create no tab.

#### Scenario: Account added twice

- **WHEN** a request adds an account that is already on the tab
- **THEN** nobody is added and the tab page says the account is already there

#### Scenario: Email used twice

- **WHEN** a user invites an email address that an invited participant or guest on the tab already has
- **THEN** nobody is added and the tab page says that email is already invited

#### Scenario: Invalid email

- **WHEN** a request adds a person with a malformed email address
- **THEN** nobody is added and the tab page asks for a valid one

#### Scenario: Same email twice while creating a tab

- **WHEN** a user creates a tab with the same email address entered for two people
- **THEN** no tab is created and they return to `/create` with an error
