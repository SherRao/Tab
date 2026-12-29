# account-deletion Specification

## Purpose
Lets a signed-in person permanently delete their own Tab account, without stranding the tabs they were on or changing anyone's balances.

## Requirements

### Requirement: User deletes their account after confirming

A signed-in user SHALL be able to permanently delete their own account from the "Your data" card on the account page. Before anything is removed, the user SHALL type their username in a confirmation dialog, and the username SHALL match after lowercasing. Deleting SHALL NOT be undoable.

#### Scenario: Correct username confirms

- **WHEN** a user named "sam_r" types "Sam_R" in the confirmation dialog and confirms
- **THEN** their account is deleted and they are signed out

#### Scenario: Wrong username

- **WHEN** a user types a username that is not theirs and confirms
- **THEN** nothing is deleted and the dialog says the username does not match

#### Scenario: Cancelled

- **WHEN** a user closes the dialog without confirming
- **THEN** nothing is deleted

### Requirement: Account with owned tabs cannot be deleted

An account that owns any tab SHALL NOT be deleted. The account page SHALL list each tab the user owns, linking to that tab's settings, and say that the tabs must be handed to another participant or deleted first. The database SHALL refuse the deletion of an owner, so a tab created while the deletion is in progress can't be left without an owner.

#### Scenario: Owner tries to delete

- **WHEN** a user who owns "Ski Trip" and "Dinner" opens the delete control
- **THEN** the control lists both tabs, each linking to its settings, and deleting is not offered

#### Scenario: Tab created during deletion

- **WHEN** a user confirms deletion and a tab naming them as owner is created before the deletion commits
- **THEN** the deletion fails with a message that the account owns tabs, and the account and the new tab both remain

### Requirement: Deletion removes the account's own data

Deleting an account SHALL remove the user, their sessions, their connected Google account, their payment handles, their notification settings, their notifications, their participant claims, and their sign-in links. The account's email address SHALL become available for a new account.

#### Scenario: Signing in again after deletion

- **WHEN** a person whose account was deleted requests a sign-in link for the same email address
- **THEN** a new account is created, and no tab, receipt, or balance from the deleted account returns to it

#### Scenario: Old sign-in link

- **WHEN** a sign-in link sent before the deletion is opened after it
- **THEN** it does not sign anyone in

### Requirement: Their tabs keep their people and balances

When an account is deleted, each participant linked to it SHALL stay on its tabs as a guest. Its name SHALL become the account's display name at deletion, and its email SHALL be cleared. Invitations to the account, or to its email address, SHALL be cleared so each becomes a guest. No receipt, amount, payment, or balance SHALL change.

#### Scenario: Balances in cents are unchanged

- **WHEN** a tab has a 1000-cent receipt split equally between "Sam" (linked) and "Ana" (guest), so Sam is owed 500 cents and Ana owes 500 cents, and Sam's account is deleted
- **THEN** the tab still shows Sam owed 500 cents and Ana owing 500 cents, and the participant is now named with Sam's display name as a guest

#### Scenario: Pending invitation by email

- **WHEN** a participant was invited by the deleted account's email address and the invitation was not accepted
- **THEN** the participant becomes a guest with no invitation, and a later sign-up with that address does not see it

### Requirement: Deletion is not tab activity

Deleting an account SHALL NOT restart the auto-settle clock of any tab it touches, and SHALL be allowed on a settled tab, since it moves no money.

#### Scenario: Deletion on an open tab

- **WHEN** an account is deleted and it was a participant on an open tab last changed a week ago
- **THEN** that tab's last-activity time is unchanged

#### Scenario: Deletion on a settled tab

- **WHEN** an account is deleted and it was a participant on a settled tab
- **THEN** the deletion succeeds and the tab stays settled
