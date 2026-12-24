# event-dashboard Specification

## Purpose
Defines how the event page arranges its sections, so that a viewer's own balance is easy to reach and the page doesn't grow with every person, payment, and group on the tab.

## Requirements

### Requirement: Balances, Settle up, and Groups share one card

The event page SHALL offer Balances, Settle up, and Groups as tabs of one card and SHALL show only the selected one, to every viewer. Receipts, the viewer's summary, and claim requests SHALL stay visible whichever tab is selected.

#### Scenario: Switching tabs

- **WHEN** a viewer on Balances selects Settle up
- **THEN** the settle-up suggestions and payment history replace the balances, and the receipts and the viewer's summary stay as they were

#### Scenario: Anonymous viewer

- **WHEN** an anonymous viewer opens the event page
- **THEN** they can open all three tabs, with the same content and controls each section offered them before

### Requirement: The selected tab is in the URL

The `view` query parameter SHALL select the tab: `balances`, `settle`, or `groups`. A missing or unknown value SHALL select Balances. Selecting another tab SHALL add a history entry and SHALL keep the scroll position; selecting the current one SHALL change nothing.

#### Scenario: Link to a tab

- **WHEN** someone opens `/e/[token]?view=settle`
- **THEN** Settle up is selected

#### Scenario: Back and refresh

- **WHEN** a viewer selects Groups, then Settle up, then goes back and refreshes
- **THEN** Groups is selected

#### Scenario: Unknown value

- **WHEN** someone opens `/e/[token]?view=other`
- **THEN** Balances is selected

#### Scenario: Back with a dialog open

- **WHEN** a viewer goes from Balances to Settle up, opens the payment editor there, and goes back
- **THEN** Balances is shown, the editor is closed, and the page scrolls

#### Scenario: Returning from sign-in to claim a guest

- **WHEN** a signed-out viewer chooses to claim a guest and signs in
- **THEN** they return to the Balances tab with the claim confirmation open

### Requirement: Tabs show counts

The Settle up tab SHALL show the number of suggested transfers and the Groups tab the number of groups. A count of zero SHALL NOT be shown.

#### Scenario: Transfers to make

- **WHEN** there are 3 suggested transfers and no groups
- **THEN** Settle up shows 3 and Groups shows no count

### Requirement: The viewer's summary comes first on narrow screens

On narrow screens the viewer's summary SHALL come before the receipts, and claim requests and the tabs after them. On wide screens the receipts SHALL be in the left column, with the summary, claim requests, and tabs in the right.

#### Scenario: Phone

- **WHEN** a participant opens an event with 20 receipts on a phone
- **THEN** their summary is above the first receipt

### Requirement: The owner's summary points to claim requests

While claims are pending, the owner's summary SHALL say how many and link to the claim requests on the same page, including when the owner is settled or isn't a participant. Nobody else SHALL see this line.

#### Scenario: Owner with a pending claim

- **WHEN** the owner opens the event page with one pending claim
- **THEN** their summary says one claim request is waiting and links to it

#### Scenario: Another participant

- **WHEN** a participant who isn't the owner opens the same page
- **THEN** their summary doesn't mention claim requests
