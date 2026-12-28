# profile-pictures Specification

## Purpose
Decides which picture stands for an account or a participant, how a user
chooses theirs, and where pictures appear, so people in a tab are easy to
tell apart and accounts are easy to tell from guests.

## Requirements

### Requirement: Every account has a generated picture by default

An account that hasn't chosen a picture SHALL show a generated picture (an identicon) in one of the sixteen colors. It SHALL be derived only from the account's id, so it SHALL NOT change when the user edits their name or username, and its pattern SHALL look the same everywhere it appears. Its color SHALL be the same everywhere outside a tab; inside a tab it is the person's color on that tab. This includes accounts created before pictures existed.

#### Scenario: New account

- **WHEN** someone completes signup
- **THEN** their header picture is a generated identicon without them choosing anything

#### Scenario: Stable across edits

- **WHEN** a user with the default picture changes their display name and username
- **THEN** their generated picture is unchanged

#### Scenario: Different accounts

- **WHEN** two different accounts both use the default picture
- **THEN** each shows the pattern generated from its own id, the same on every page

#### Scenario: Sixteen colors arrive

- **WHEN** this change is released
- **THEN** an existing account's generated picture may change color, and its pattern is unchanged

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

A participant not linked to an account (a guest or an invited person) SHALL show a square in their color on that tab with the first letter of their name, uppercased, instead of a picture.

#### Scenario: Guest

- **WHEN** a tab shows the guest "sam"
- **THEN** a square in Sam's color with "S" appears next to their name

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

### Requirement: People in a tab have distinct colors

Inside a tab, the system SHALL give each person one color from a fixed set of sixteen, spread evenly around the color wheel. A person SHALL NOT get a color next to one already in use while a color not next to any is free. Two people SHALL NOT share a color until all sixteen are in use. Among people with pictures, colors SHALL be assigned in the order they were added. Color SHALL only support the name shown beside it, never replace it.

#### Scenario: Two accounts with the same generated color

- **WHEN** two people on a tab have generated pictures of the same color
- **THEN** the one added first keeps that color and the other shows a different one

#### Scenario: Someone with a picture is added

- **WHEN** a person with a picture is added to a tab
- **THEN** everyone already there with a picture keeps their color

#### Scenario: Eight or fewer people

- **WHEN** a tab has eight people
- **THEN** no two of them have neighboring colors

#### Scenario: More than sixteen people

- **WHEN** a tab has a seventeenth person
- **THEN** that person gets a color already in use and the page still names them beside it

### Requirement: A person's color comes from their picture

A person's color on a tab SHALL be the closest of the sixteen to the main color of their picture that is free for them under the rules above, in the order people were added. The main color SHALL be read from the picture itself, not assigned by hand. A person with no picture, or whose picture has no clear color, SHALL get the unused color farthest from the colors in use, once everyone with a picture color has theirs.

#### Scenario: Animal picture

- **WHEN** the only person on a tab with a blue picture chose the shiba, which is mostly blue
- **THEN** their name shows on blue

#### Scenario: Two similar pictures

- **WHEN** two people on a tab both have mostly orange pictures
- **THEN** the one added first gets the closest orange, and the other gets the closest color that isn't next to it

#### Scenario: Guest

- **WHEN** a guest with no picture is on the tab
- **THEN** they get an unused color, and no one with a picture loses their closest color to them

### Requirement: New accounts choose a picture at signup

The signup form SHALL show the same preset picker as the account page, with the generated picture preselected. Submitting the form with a preset SHALL create the account with that preset as its picture. Submitting with the generated picture, or with no picture, SHALL create the account with its generated picture. A picture value that is not in the preset set SHALL NOT create the account; the form SHALL show an error and keep the signup token so the person can retry. The same form SHALL be shown to people who sign up with Google.

#### Scenario: Pick a preset at signup

- **WHEN** a new account chooses the otter preset and submits the signup form
- **THEN** the otter shows in their header menu and next to their name in every tab where they are linked, and they go to their destination

#### Scenario: Keep the generated picture at signup

- **WHEN** a new account submits the form with the generated picture still selected
- **THEN** the account keeps its generated picture, and they go to their destination

#### Scenario: Unknown preset at signup

- **WHEN** a signup request names a preset that isn't in the set
- **THEN** no account is created, the form shows a picture error, and the person can submit again without requesting a new link

#### Scenario: Google sign-up

- **WHEN** a new account is created through a first Google sign-in
- **THEN** the signup form shows the same picture choice with the generated picture preselected
