# Spec Delta

## MODIFIED Requirements

### Requirement: Event ownership

Every event SHALL have one owner: the account that created it, or the account the tab was later handed to. An event SHALL NOT be left without an owner, so its owner's account cannot be deleted while it owns any tab. The `/tabs` page SHALL list the events the viewer owns, and separately the ones they are on but don't own, each linking to its event page.

#### Scenario: Creator becomes owner

- **WHEN** a signed-in user creates an event
- **THEN** their account is its owner

#### Scenario: Owned and shared tabs

- **WHEN** a user who owns "Ski Trip" and is a participant on a friend's "Dinner" opens `/tabs`
- **THEN** "Ski Trip" is listed under the tabs they own and "Dinner" under the tabs they're on

#### Scenario: Signed-out visitor opens the list

- **WHEN** a signed-out visitor opens `/tabs`
- **THEN** they are sent to sign in and returned to `/tabs` afterward

#### Scenario: Handed-over tab moves to the new owner's list

- **WHEN** the owner of "Ski Trip" hands it to a participant linked to another account, and that account opens `/tabs`
- **THEN** "Ski Trip" is listed under the tabs that account owns, and the previous owner sees it under the tabs they're on

#### Scenario: Owner's account cannot be deleted while it owns a tab

- **WHEN** the owner of "Ski Trip" tries to delete their account before handing the tab over
- **THEN** the deletion is refused and "Ski Trip" stays owned by that account
