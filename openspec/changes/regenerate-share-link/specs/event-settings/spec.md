# Spec Delta

## ADDED Requirements

### Requirement: Owner regenerates the link from settings

The settings page SHALL show the current share link with a working "Regenerate" control, separate
from the save form. It SHALL replace the link only after the owner confirms a warning that the old
link stops working. Afterward the owner SHALL be on the settings page at the new link, told that
the link was replaced. While the settings form has unsaved edits, the confirmation SHALL NOT offer
to replace the link; it SHALL say the edits must be saved or discarded first.

#### Scenario: Confirm

- **WHEN** the owner chooses "Regenerate" with no unsaved edits in the settings form, and confirms
- **THEN** they are on the new link's settings page, which shows the new link and says it was replaced

#### Scenario: Unsaved settings edits

- **WHEN** the owner has changed the settings form and not saved it, then chooses "Regenerate"
- **THEN** the confirmation explains that unsaved changes will be lost, and offers no "Replace link"
  action; Cancel still closes it, and the link is unchanged

#### Scenario: Confirmation required

- **WHEN** the owner chooses "Regenerate"
- **THEN** a confirmation says the old link will stop working, and the link is still unchanged

#### Scenario: Cancel

- **WHEN** the owner dismisses the confirmation
- **THEN** the link is unchanged

#### Scenario: Settled or draft tab

- **WHEN** the owner opens settings for a settled or draft tab
- **THEN** "Regenerate" is enabled

### Requirement: Saving the settings keeps the link and owner

Saving the settings form SHALL never change the tab's share link, settled state, or owner, even
when the request carries values for them.

#### Scenario: Forged values are ignored

- **WHEN** a settings save includes values for settled, share link, or owner
- **THEN** those values are ignored: the event's settled state, link, and owner are unchanged

## REMOVED Requirements

### Requirement: Planned settings appear disabled

**Reason**: Regenerate was the last planned control, and it now works.
**Migration**: See "Owner regenerates the link from settings"; the forged-values rule moves to
"Saving the settings keeps the link and owner".
