# Spec Delta

## MODIFIED Requirements

### Requirement: Viewer net-position summary

When a signed-in participant views an event, the system SHALL show them a summary of their net balance and every current settle-up suggestion they are part of, whether they pay or are paid. Each suggestion SHALL name the other person and the amount. The summary SHALL say the viewer is settled only when no suggestion involves them.

When all their suggestions run the same way, the summary SHALL say how many people they settle with. When they run both ways, which can happen with simplified payments off, it SHALL give the overall net balance without a number of people.

On a draft (see `tab-draft`) it SHALL instead give the net balance as a running total that can still change, list no suggestion, and not say the viewer is settled.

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

#### Scenario: Viewer owes on a draft
- **WHEN** a participant with a balance of -4210 cents opens a draft
- **THEN** the summary says that so far they owe $42.10, that the tab isn't ready to pay, and lists no transfers

#### Scenario: Viewer is owed or even on a draft
- **WHEN** a participant with a positive or zero balance opens a draft
- **THEN** the summary says that so far they get back that amount, or are even, and never that they are all settled
