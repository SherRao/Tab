# viewer-summary Specification

## Purpose
Shows the signed-in viewer their personal net position on the event dashboard so they can instantly see what they owe or are owed without scanning the full balance list.

## Requirements

### Requirement: Viewer net-position summary

When a signed-in participant views an event, the system SHALL show them a summary of their net balance and every current settle-up suggestion they are part of, whether they pay or are paid. Each suggestion SHALL name the other person and the amount. The summary SHALL say the viewer is settled only when no suggestion involves them.

When all their suggestions run the same way, the summary SHALL say how many people they settle with. When they run both ways, which can happen with simplified payments off, it SHALL give the overall net balance without a number of people.

#### Scenario: Viewer is owed money

- **WHEN** the viewer paid a 1000-cent receipt split equally among three people, and the suggestions are Ana paying them 334 cents and Ben paying them 333
- **THEN** the summary reads "You get back $6.67 from 2 people" and lists $3.34 from Ana and $3.33 from Ben

#### Scenario: Viewer owes money

- **WHEN** the suggestions are the viewer paying Ana 2410 cents and Dev 1800 cents
- **THEN** the summary reads "You owe $42.10 to 2 people" and lists $24.10 to Ana and $18.00 to Dev

#### Scenario: Suggestions run both ways

- **WHEN** simplified payments is off and the suggestions are the viewer paying Ana 1000 cents and Ben paying the viewer 400 cents
- **THEN** the summary says they owe $6.00 overall and lists both transfers

#### Scenario: Net zero with transfers left

- **WHEN** simplified payments is off and the suggestions are Ana paying the viewer 1000 cents and the viewer paying Ben 1000 cents
- **THEN** the summary says they come out even once both are paid, lists both transfers, and doesn't say they are settled

#### Scenario: Viewer is settled

- **WHEN** no suggestion involves the viewer
- **THEN** the summary reads "You're all settled" and lists nothing

### Requirement: Non-participant viewer nudge

When a signed-in user views an event dashboard but is not yet a participant, the system SHALL display a nudge indicating they are not in the tab.

#### Scenario: Signed-in non-participant
- **WHEN** a signed-in user views an event and is not a participant
- **THEN** the dashboard displays "You're not in this tab yet"

### Requirement: Anonymous viewer exclusion

The system SHALL NOT display any personal summary for anonymous (not signed-in) viewers.

#### Scenario: Anonymous viewer
- **WHEN** a user views an event without being signed in
- **THEN** no personal summary is displayed

### Requirement: Mark as paid from the summary

Each listed suggestion SHALL have a "Mark as paid" control that opens the payment editor filled in with its sender, recipient, and amount, whichever tab is selected.

#### Scenario: Paying someone

- **WHEN** the viewer is on the Groups tab and marks their 2410-cent transfer to Ana as paid
- **THEN** the payment editor opens from the viewer to Ana for $24.10, and after saving, the transfer is gone from the summary and Groups is still selected

#### Scenario: Being paid

- **WHEN** Ben's 333-cent transfer to the viewer is listed
- **THEN** the viewer can mark it as paid, and the payment is saved from Ben to the viewer for 333 cents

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
