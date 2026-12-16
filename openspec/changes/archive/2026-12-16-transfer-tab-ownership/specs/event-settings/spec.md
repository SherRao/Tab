# Spec Delta

## MODIFIED Requirements

### Requirement: Planned settings appear disabled

The settings page SHALL show controls for mark as settled and regenerate share link, each in its group and styled like the working controls, but disabled. They SHALL show the event's current state where one exists, and saving SHALL never change anything through them.

#### Scenario: Disabled controls render

- **WHEN** the owner opens settings
- **THEN** an unchecked "mark as settled" control and the share link with a regenerate control are shown, and neither can be changed

#### Scenario: Forged values are ignored

- **WHEN** a save request includes values for settled, share link, or owner
- **THEN** those values are ignored: the event's token and owner are unchanged, and only name, date, currency, and simplified payments are saved

## ADDED Requirements

### Requirement: Owner transfers the tab from settings

The settings page SHALL show an "Owner" control that lists the event's current owner and the participants eligible to receive the tab (those linked to a signed-in account, excluding the current owner). Choosing a participant and confirming SHALL transfer ownership as described in `events`, and the page SHALL then show the new owner. The control SHALL be enabled only to the owner. The transfer SHALL be a separate action from saving the settings form, so saving the form SHALL NOT change the owner.

#### Scenario: Owner sees eligible people

- **WHEN** the owner opens settings for a tab with two linked participants, one guest, and one invited participant besides themselves
- **THEN** the Owner control lists the owner and the two linked participants, and does not list the guest or the invited participant

#### Scenario: Owner transfers from settings

- **WHEN** the owner picks a linked participant in the Owner control and confirms
- **THEN** the former owner is sent to the event page, which shows the new owner, and they no longer have settings access

#### Scenario: Saving the form does not transfer

- **WHEN** the owner changes the name and saves without touching the Owner control
- **THEN** the name is saved and the owner is unchanged

#### Scenario: Eligible list with no candidates

- **WHEN** the owner opens settings for a tab with no participant linked to another account
- **THEN** the Owner control shows only the owner and explains that the tab can be handed over once someone else has joined with an account

#### Scenario: Previous owner sees no owner control

- **WHEN** the previous owner opens the settings link after a transfer
- **THEN** they are sent to the event page with an error saying only the owner can change settings
