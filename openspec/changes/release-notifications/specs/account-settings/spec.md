# Spec Delta

## MODIFIED Requirements

### Requirement: Notifications card holds the notification settings

The account page SHALL show a notifications card, with the anchor `#notifications`, where the user chooses per category whether to be told in the app and by email. Its behavior is specified by the `notifications` capability ("Notification settings on the account page"). Its copy SHALL promise only the events that notify (being added to a tab, claim requests and answers, payments, and Tab updates), not receipts.

#### Scenario: Card is shown

- **WHEN** a user opens the account page
- **THEN** a notifications card lists the five categories, each with an "In the app" and a "By email" checkbox, and a Save button

#### Scenario: Tab updates row

- **WHEN** a user who never saved notification settings opens the account page
- **THEN** the Tab updates row has "In the app" checked and "By email" cleared, with a hint that it covers new features and improvements in Tab
