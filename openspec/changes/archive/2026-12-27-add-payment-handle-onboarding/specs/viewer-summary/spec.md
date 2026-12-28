# Spec Delta

## ADDED Requirements

### Requirement: The summary prompts for a missing payment handle
The viewer's summary SHALL show a prompt to add a payment handle when at least one suggested transfer pays the viewer and they have saved no handle. The prompt SHALL link to the payment handles on the account page. It SHALL NOT show on a draft tab, to anyone else, or once the viewer has a handle.

#### Scenario: Owed with no handle
- **WHEN** a 1000-cent receipt paid by the viewer is split equally among three with the viewer first in participant order (so the spare cent is the viewer's), Ana and Ben are each suggested to pay them 333 cents, and the viewer has no handle
- **THEN** their summary shows the prompt once

#### Scenario: Only owes money
- **WHEN** every suggestion involving the viewer is one they pay
- **THEN** there is no prompt

#### Scenario: Both directions
- **WHEN** simplified payments is off and the viewer both pays and is paid, with no handle
- **THEN** the prompt shows

#### Scenario: Handle added
- **WHEN** a viewer who saw the prompt saves a handle and returns to the tab
- **THEN** the prompt is gone

#### Scenario: Draft, settled, or not on the tab
- **WHEN** the tab is a draft, or no suggestion pays the viewer, or the viewer is anonymous or not a participant
- **THEN** there is no prompt
