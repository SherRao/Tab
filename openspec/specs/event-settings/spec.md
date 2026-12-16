# event-settings Specification

## Purpose

Gives an event's owner one settings page for the tab: editing its name, date,
and currency, choosing how settle-up works, deleting it, and the place where
settings planned next will appear.

## Requirements

### Requirement: Owner opens settings from the event page

The event page SHALL show a Settings control next to the add-receipt control in its header, only when the viewer is the event's owner. It SHALL open the event's settings page.

#### Scenario: Owner sees Settings

- **WHEN** the event owner views their event
- **THEN** a Settings control appears next to "Add receipt" and opens the settings page

#### Scenario: Others don't see Settings

- **WHEN** a signed-out viewer, or a signed-in user who is not the owner, views the event
- **THEN** no Settings control is shown

### Requirement: Only the owner can open the settings page

The settings page SHALL be available only to the event's owner. A signed-out visitor SHALL be sent to sign in and returned to the settings page afterward. A signed-in user who is not the owner SHALL be sent to the event page with an error saying only the owner can change settings.

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor opens the settings page link
- **THEN** they are sent to sign in, and after signing in they return to the settings page

#### Scenario: Non-owner

- **WHEN** a signed-in user who is not the owner opens the settings page link
- **THEN** they land on the event page with an error saying only the owner can change settings

#### Scenario: Unknown link

- **WHEN** anyone opens the settings page for a token that matches no event
- **THEN** the not-found page is shown

### Requirement: Settings page shows the current values

The settings page SHALL open with the event's current name, date (none, one day, or a range), currency, and simplified-payments setting filled in.

#### Scenario: Dated tab with simplification off

- **WHEN** the owner opens settings for "Ski Trip", dated 2027-01-12 to 2027-01-15, in EUR, with simplified payments off
- **THEN** the name field reads "Ski Trip", the date is set to a range from 2027-01-12 to 2027-01-15, the currency reads "Euro (EUR)", and simplified payments is unchecked

#### Scenario: Undated tab

- **WHEN** the owner opens settings for an undated tab
- **THEN** the date fields are empty

### Requirement: Owner saves the settings together

Saving the settings form SHALL update the event's name, date, currency, and simplified-payments setting in one step. Afterward the owner SHALL land on the event page, which, along with the tabs list, shows the new values.

#### Scenario: Rename and redate

- **WHEN** the owner changes the name to "Ski Trip 2027", sets the date to 2027-02-01, and saves
- **THEN** the event page and the owner's tabs list show "Ski Trip 2027" dated 2027-02-01

#### Scenario: Clear the date

- **WHEN** the owner clears the date of a dated tab and saves
- **THEN** the tab is undated: the event page shows no date line and the tabs list shows its creation date

#### Scenario: Turn simplification off

- **WHEN** the owner unchecks simplified payments and saves
- **THEN** every viewer's settle-up shows the direct settlement

#### Scenario: Change currency

- **WHEN** the owner of a CAD tab whose grand total is 123450 picks "US dollar (USD)" and saves
- **THEN** the event page shows the grand total as $1,234.50

### Requirement: Settings input is validated like event creation

The name SHALL be required after trimming whitespace and at most 100 characters. The date SHALL follow the event date rules: empty, one day, or a range whose end is after its start. The currency SHALL be a supported currency and SHALL follow the rule for changing a tab's currency. Invalid input SHALL leave the event unchanged and show the settings page again with an error.

#### Scenario: Blank name

- **WHEN** the owner clears the name, or enters only spaces, and saves
- **THEN** the event is unchanged and the settings page shows an error saying a name is required

#### Scenario: Invalid range is flagged before saving

- **WHEN** the owner edits a range so its start, 2027-03-01, falls after its end, 2027-01-15
- **THEN** the settings page immediately shows an error under the date saying the end must be after the start, and Save is disabled until the range is valid again

#### Scenario: Range ending before it starts

- **WHEN** the owner sets a range from 2027-01-15 to 2027-01-12 and saves
- **THEN** the event is unchanged and the settings page shows an error about the date

#### Scenario: Different decimals once money exists

- **WHEN** the owner of a CAD tab with at least one expense or payment picks "Japanese yen (JPY)" and saves
- **THEN** the event, including its name, date, and simplified-payments setting, is unchanged and the settings page shows an error explaining that the currency can only change to one with the same decimals once the tab has expenses or payments

#### Scenario: Unsupported currency

- **WHEN** a settings save carries a currency code outside the supported list
- **THEN** the event is unchanged and the settings page shows an error

### Requirement: Only the owner can save settings

The system SHALL reject a settings save from anyone but the event's owner, leaving the event unchanged, even when the request is sent directly rather than through the page.

#### Scenario: Non-owner submits a save

- **WHEN** a signed-in user who is not the owner submits a settings save for the event
- **THEN** the name, date, currency, and simplified-payments setting are unchanged and they land on the event page with an error saying only the owner can change settings

#### Scenario: Signed-out request

- **WHEN** a request to save settings arrives with no session
- **THEN** nothing changes and the visitor is sent to sign in

### Requirement: Settings page holds the delete control

The settings page SHALL end with a danger zone holding the "Delete tab" control, set apart from the other settings and separate from the save form.

#### Scenario: Delete from settings

- **WHEN** the owner clicks "Delete tab" on the settings page and confirms
- **THEN** the tab is deleted as described by event deletion

### Requirement: Planned settings appear disabled

The settings page SHALL show controls for mark as settled and regenerate share link, each in its group and styled like the working controls, but disabled. They SHALL show the event's current state where one exists, and saving SHALL never change anything through them.

#### Scenario: Disabled controls render

- **WHEN** the owner opens settings
- **THEN** an unchecked "mark as settled" control and the share link with a regenerate control are shown, and neither can be changed

#### Scenario: Forged values are ignored

- **WHEN** a save request includes values for settled, share link, or owner
- **THEN** those values are ignored: the event's token and owner are unchanged, and only name, date, currency, and simplified payments are saved

### Requirement: Owner edits the tab description

The settings page SHALL include a description field, saved together with the name, date, currency, and simplified-payments setting. A description longer than 500 characters SHALL be refused, and the settings SHALL NOT change. A blank description SHALL clear it. Only the owner can change it.

#### Scenario: Owner sets a description

- **WHEN** the owner enters "Four nights in Lisbon" and saves
- **THEN** the event page shows that description, and reopening settings shows it in the field

#### Scenario: Too long

- **WHEN** the owner submits a description of 501 characters
- **THEN** the owner returns to the settings page with an error and the stored description is unchanged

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
