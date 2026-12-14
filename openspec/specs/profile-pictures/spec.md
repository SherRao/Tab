# profile-pictures Specification

## Purpose
Decides which picture stands for an account or a participant, how a user
chooses theirs, and where pictures appear, so people in a tab are easy to
tell apart and accounts are easy to tell from guests.

## Requirements

### Requirement: Every account has a generated picture by default

An account that hasn't chosen a picture SHALL show a generated picture (an identicon). It SHALL be derived only from the account's id, so it SHALL NOT change when the user edits their name or username, and SHALL look the same everywhere it appears. This includes accounts created before pictures existed.

#### Scenario: New account

- **WHEN** someone completes signup
- **THEN** their header picture is a generated identicon without them choosing anything

#### Scenario: Stable across edits

- **WHEN** a user with the default picture changes their display name and username
- **THEN** their generated picture is unchanged

#### Scenario: Different accounts

- **WHEN** two different accounts both use the default picture
- **THEN** each shows the picture generated from its own id, the same on every page

### Requirement: User chooses a preset picture

The account page SHALL offer a fixed set of preset pictures and the generated picture. Choosing one SHALL make it the user's picture everywhere. Choosing the generated picture SHALL restore the default. The system SHALL accept only presets in the set.

#### Scenario: Pick a preset

- **WHEN** a user chooses the otter preset and saves
- **THEN** the otter shows in their header menu and next to their name in every tab where they are linked

#### Scenario: Back to generated

- **WHEN** a user with the otter preset chooses the generated picture and saves
- **THEN** their picture is their generated identicon again

#### Scenario: Unknown preset

- **WHEN** a request asks to set a preset that isn't in the set
- **THEN** the user's picture is unchanged and an error is shown

### Requirement: Preset pictures are served by the app

Preset pictures SHALL be served from the app's own origin, with no request to a third-party host when a picture is shown. The app SHALL include credits naming the source of the preset pictures.

#### Scenario: Rendering a preset

- **WHEN** a tab page shows a participant with a preset picture
- **THEN** the image loads from the app's own origin

### Requirement: Participants without an account show an initial

A participant not linked to an account (a guest or an invited person) SHALL show a plain neutral square with the first letter of their name, uppercased, instead of a picture.

#### Scenario: Guest

- **WHEN** a tab shows the guest "sam"
- **THEN** a neutral square with "S" appears next to their name

#### Scenario: Invite accepted

- **WHEN** an invited participant signs up and is linked to their new account
- **THEN** the tab shows their account picture instead of the initial

### Requirement: Pictures appear next to people in a tab

Inside a tab, each person's picture or initial SHALL appear next to their name in the people and balances list, the settle-up suggestions, the payment history, and pending claim requests. Account search results when adding people SHALL show each account's picture.

#### Scenario: Balances list

- **WHEN** anyone who can view a tab looks at its people and balances
- **THEN** each linked participant shows their account picture and each other participant shows their initial

#### Scenario: Settle-up and payment history

- **WHEN** a tab shows a suggested transfer or a recorded payment
- **THEN** both the sender and the recipient show their picture or initial

#### Scenario: Adding people

- **WHEN** a signed-in user searches for accounts to add to a tab
- **THEN** each result shows that account's picture

### Requirement: Pictures are decorative

A picture or initial SHALL be hidden from assistive technology wherever the person's name is shown beside it. The header menu button SHALL have an accessible name for the menu.

#### Scenario: Screen reader in balances

- **WHEN** a screen reader reads a row in the balances list
- **THEN** it reads the person's name once, not a picture description in addition

#### Scenario: Header button

- **WHEN** a screen reader focuses the header picture
- **THEN** it announces it as the account menu button
