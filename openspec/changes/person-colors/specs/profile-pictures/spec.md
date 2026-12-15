# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Participants without an account show an initial

A participant not linked to an account (a guest or an invited person) SHALL show a square in their color on that tab with the first letter of their name, uppercased, instead of a picture.

#### Scenario: Guest

- **WHEN** a tab shows the guest "sam"
- **THEN** a square in Sam's color with "S" appears next to their name

#### Scenario: Invite accepted

- **WHEN** an invited participant signs up and is linked to their new account
- **THEN** the tab shows their account picture instead of the initial
