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

A signed-in user SHALL add people, when creating a tab or on the page of a tab they may write to (see "Access tiers" in `events`), by typing into one box and picking suggestions. Suggestions SHALL include matching accounts, inviting the typed text when it is an email address, and adding it as a guest. Typed text SHALL NOT be linked to an account unless the user picks that account.

#### Scenario: Pick an account

- **WHEN** a user types part of a username, picks an account, and confirms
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

Account search SHALL be available only to signed-in users. An email address SHALL match only when typed whole. Text that contains "@" after any leading one SHALL match nothing but a whole email address. Search needs at least two characters, not counting a leading "@", and returns at most eight accounts, each with only its username, display name, picture choice, and id. It SHALL NOT return the searcher's own account or any email address.

#### Scenario: Part of an email

- **WHEN** a signed-in user searches for part of another user's email address that isn't in their username or display name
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

### Requirement: Picking several people at once

The list SHALL stay open while the user picks, and picking a selected row again SHALL unselect it. After a pick from typed results the box SHALL clear and show the suggestions and selected people. On a new tab, selections are part of the form until it is submitted. On an existing tab, nobody SHALL be added until the user presses a button naming how many will be added.

#### Scenario: Unselect before adding

- **WHEN** a user selects two people on a tab, unselects one, and presses "Add 1 person"
- **THEN** only the other is added

#### Scenario: Close without adding

- **WHEN** a user selects people on a tab's page and presses Escape or leaves the list
- **THEN** nobody is added and the selection is cleared

#### Scenario: Done on a new tab

- **WHEN** a user selects people while creating a tab and presses "Done"
- **THEN** the list closes and they stay in the people being added

#### Scenario: One refused

- **WHEN** a batch holds someone who can't be added
- **THEN** nobody in it is added and the tab page says why

### Requirement: Finding accounts by name

For any account, search SHALL match, ignoring case, part of its username, or its display name from the start of the name or of a word in it (words are separated by spaces or hyphens). Text starting with "@" SHALL match usernames only. Every other character SHALL be matched literally. Accounts that share no tab with the searcher SHALL NOT be matched more loosely than this.

#### Scenario: Start of a word

- **WHEN** a user searches "sha" and a stranger's display name is "Priya Shah"
- **THEN** that account is returned

#### Scenario: Middle of a stranger's display name

- **WHEN** a user searches "iya" and a stranger's display name is "Priya Shah" and their username doesn't contain it
- **THEN** that account is not returned

#### Scenario: At sign

- **WHEN** a user searches "@sam"
- **THEN** accounts whose username contains "sam" are returned, and none matched by display name alone

#### Scenario: Wildcard characters

- **WHEN** a user searches "__"
- **THEN** only accounts with two underscores in a row in their username or at a word start in their display name are returned

### Requirement: Looser matching for people you share a tab with

An account shares a tab with the searcher when both are linked to a participant on it. For those accounts, search SHALL also match anywhere in the display name, ignore accents, and tolerate typing errors: none for a word of three characters or fewer, one for four to seven, two for eight or more. Swapping two adjacent letters counts as one. Text made only of separators (spaces, hyphens, underscores, dots) gets no typo tolerance.

#### Scenario: Swapped letters

- **WHEN** a user searches "jonh" and someone they share a tab with is named "John"
- **THEN** that account is returned

#### Scenario: Same typo for a stranger

- **WHEN** a user searches "jonh" and a stranger is named "John"
- **THEN** that account is not returned

#### Scenario: Only punctuation

- **WHEN** a user searches "__" or ".." and no one they share a tab with has that text in their name
- **THEN** none of those people are returned

#### Scenario: Accents

- **WHEN** a user searches "jose" and someone they share a tab with is named "José"
- **THEN** that account is returned

#### Scenario: Pending claim

- **WHEN** a user has only asked to claim a guest on a tab
- **THEN** that tab's people don't count as sharing it with them

### Requirement: Search result order

Results SHALL list an exact username or email match first, then accounts that share a tab with the searcher, then everyone else. Accounts that share a tab SHALL be ordered by how well they match, then by the number of shared tabs, then by the newest shared tab, then by username. Everyone else SHALL be ordered by username.

#### Scenario: Familiar person first

- **WHEN** a user searches "sam", which matches both someone they share a tab with and a stranger, neither exactly
- **THEN** the person they share a tab with is listed first

#### Scenario: Exact username among many matches

- **WHEN** more than eight accounts match and one has exactly the typed username
- **THEN** that account is listed first

### Requirement: Suggesting people you split with

When the add-people box is focused and empty, it SHALL suggest up to twenty accounts that share a tab with the user and aren't already added, ordered by the number of shared tabs, then the newest shared tab, then username. Suggestions SHALL NOT include guests, invited people, or the user. With nothing to suggest, no list SHALL open.

#### Scenario: Focus the empty box

- **WHEN** a user who has split with Dana on another tab focuses the empty box
- **THEN** Dana is suggested and can be picked without typing

#### Scenario: Already on the tab

- **WHEN** a suggested account is already on the tab
- **THEN** it is not suggested

#### Scenario: A picked suggestion

- **WHEN** the user picks a suggestion
- **THEN** the list stays open and its row stays where it is, marked as selected

#### Scenario: First tab

- **WHEN** a user who shares no tab with anyone focuses the empty box
- **THEN** no list opens

#### Scenario: Leaving the box

- **WHEN** keyboard focus moves out of the box and its list, or the user presses Escape
- **THEN** the list closes
