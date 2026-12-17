# Spec Delta

## MODIFIED Requirements

### Requirement: Preferences choose the channels per category

Each user SHALL have, for each of five categories (being added to a tab, claim requests, claim answers, payments, Tab updates), an "in the app" setting and a "by email" setting. Every setting SHALL be on by default except "by email" for Tab updates, which SHALL be off by default. A notified event SHALL create an in-app notification only when the recipient's in-app setting for its category is on, and SHALL send an email only when the email setting is on. The two settings SHALL NOT affect each other. Changing a setting SHALL NOT change notifications that already exist, and SHALL apply to events from then on.

#### Scenario: Defaults

- **GIVEN** Sam has never saved notification settings
- **WHEN** Maya adds Sam to a tab by username
- **THEN** Sam gets an in-app notification and an email

#### Scenario: Tab updates default to the app only

- **GIVEN** Sam has never saved notification settings
- **WHEN** a release is announced
- **THEN** Sam gets an in-app notification and no email

#### Scenario: Email off, in-app on

- **GIVEN** Sam turned off email for payments and left in-app on
- **WHEN** Maya records a payment to Sam
- **THEN** Sam gets the in-app notification and no email

#### Scenario: Both off

- **GIVEN** Sam turned off both channels for claim answers
- **WHEN** Maya approves Sam's claim
- **THEN** Sam gets no notification and no email, and is still linked to the person

#### Scenario: Claim answers cover approved and denied

- **GIVEN** Sam turned off email for claim answers
- **WHEN** Maya denies one of Sam's claims
- **THEN** Sam gets no email for it

### Requirement: Notification emails

A notified tab event SHALL send one email to the recipient's account email address, from the same address and through the same delivery as Tab's other emails, in plain text and HTML. It SHALL name the actor and the tab, say what happened with the same wording as the in-app notification, show the payment's amount for a payment, link to the tab (to its claim requests for a pending claim request, to its Settle up tab for a payment), and link to the notification settings. It SHALL NOT show anyone's email address. A failed send SHALL NOT fail the action that caused it. Nobody SHALL be emailed about their own action. People added to a tab by email invitation or as a guest SHALL NOT get a notification email, and the invitation email is unchanged. Release emails are specified by the `release-notes` capability.

#### Scenario: Payment email

- **GIVEN** Sam has email on for payments
- **WHEN** Maya records a 2050-cent payment from Jo (a guest) to Sam in "Tofino weekend", CAD
- **THEN** Sam gets an email saying Jo paid them CA$20.50, recorded by Maya, with a link to the tab's Settle up tab and a link to the notification settings

#### Scenario: Claim request email

- **WHEN** Sam asks to claim "Sam" in Maya's "Tofino weekend"
- **THEN** Maya's email says Sam asked to join "Tofino weekend" as "Sam" and links to the tab's claim requests

#### Scenario: User-typed text is escaped

- **GIVEN** a tab is named `<b>Trip</b>` and Maya's display name contains `&`
- **WHEN** an email about the tab is built
- **THEN** the HTML version shows both as plain text

#### Scenario: Delivery fails

- **GIVEN** the email provider rejects the send
- **WHEN** Maya records a payment to Sam
- **THEN** the payment is saved and Sam still gets the in-app notification

#### Scenario: Own action

- **WHEN** Maya records a payment she received
- **THEN** Maya gets no email

### Requirement: Notification settings on the account page

The account page SHALL show a notifications card with, for each of the five categories, a labeled "In the app" and a labeled "By email" checkbox reflecting the saved setting (its default when nothing is saved), and one Save button. Saving SHALL store all of them for the signed-in user only, show a saved message, and never take a user id from the form. Each checkbox SHALL have an accessible name that includes its category. The card SHALL be reachable by the link `/account#notifications`. A signed-out visitor to the account page SHALL be sent to sign in as before.

#### Scenario: Save settings

- **WHEN** Sam turns off "By email" for payments and saves
- **THEN** the page shows a saved message, the card shows that box cleared, and the other boxes are unchanged

#### Scenario: Unchecked is off

- **GIVEN** every box shows its default
- **WHEN** Sam clears "In the app" for claim requests and saves
- **THEN** only that setting changes to off, and the other nine keep their defaults

#### Scenario: Opt in to Tab updates by email

- **GIVEN** Sam has never saved notification settings
- **WHEN** Sam opens the account page
- **THEN** "By email" for Tab updates is cleared and every other box is checked

#### Scenario: Another user's settings

- **WHEN** a form post carries a user id or an unknown category
- **THEN** only the signed-in user's own known categories are written

#### Scenario: Bell reflects the change

- **GIVEN** Sam has an unread payment notification and the bell shows 1
- **WHEN** Sam turns off in-app payments and saves
- **THEN** the unread notification stays and still counts, and later payments add none

### Requirement: Opening a notification marks it read and goes to its tab

Opening a notification SHALL mark it read and take the recipient to what it is about:

- a pending claim request opens the tab's claim requests section;
- a payment opens the tab's payments section;
- a release opens that release on `/whats-new`;
- anything else opens the tab's page.

Viewing the bell panel or the notifications page SHALL NOT by itself mark anything read.

#### Scenario: Opening a pending claim request

- **WHEN** Maya opens the notification for Sam's pending claim on "Tofino weekend"
- **THEN** it's marked read, and the tab's page opens at its claim requests section

#### Scenario: Opening a payment notification

- **WHEN** Maya opens the notification for Sam's payment
- **THEN** it's marked read, and the tab's page opens at its payments section

#### Scenario: Opening a release notification

- **WHEN** Maya opens the notification for a release
- **THEN** it's marked read, and `/whats-new` opens at that release

#### Scenario: Just looking

- **WHEN** Maya opens the bell and the notifications page without opening any notification
- **THEN** Maya's unread notifications stay unread

## ADDED Requirements

### Requirement: Release notifications in the bell and on the page

A release notification SHALL appear in the bell panel and on `/notifications` like any other notification, ordered by when it was created, counting toward the bell while unread, and marked read by opening it or by "Mark all read". It SHALL read "What's new in Tab:" followed by the release's current headline, with no tab line and no version number, and SHALL fall back to a generic "Tab has been updated" line when the release's notes no longer exist. It SHALL never wait on its recipient.

#### Scenario: Release in the bell

- **GIVEN** Sam has one unread release notification and nothing else
- **WHEN** Sam views any page with the header
- **THEN** the bell shows a badge of 1, and the panel lists "What's new in Tab:" with the headline

#### Scenario: Headline corrected later

- **GIVEN** Sam has a notification for 0.16.0
- **WHEN** a later release changes 0.16.0's headline in content
- **THEN** Sam's notification shows the new headline

#### Scenario: Mark all read

- **GIVEN** Sam has an unread release notification
- **WHEN** Sam chooses "Mark all read"
- **THEN** it is read and no longer counts toward the bell
