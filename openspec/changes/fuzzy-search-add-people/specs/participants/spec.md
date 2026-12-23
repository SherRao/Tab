# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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

When the add-people box is focused and empty, it SHALL suggest up to six accounts that share a tab with the user and aren't already added, ordered by the number of shared tabs, then the newest shared tab, then username. Suggestions SHALL NOT include guests, invited people, or the user. With nothing to suggest, no list SHALL open.

#### Scenario: Focus the empty box

- **WHEN** a user who has split with Dana on another tab focuses the empty box
- **THEN** Dana is suggested and can be picked without typing

#### Scenario: Already on the tab

- **WHEN** a suggested account is already on the tab or in the list of people being added
- **THEN** it is not suggested

#### Scenario: First tab

- **WHEN** a user who shares no tab with anyone focuses the empty box
- **THEN** no list opens

#### Scenario: Leaving the box

- **WHEN** keyboard focus moves out of the box and its list, or the user presses Escape
- **THEN** the list closes
