# Spec Delta

## ADDED Requirements

### Requirement: A tab marked ready notifies the people with a transfer
When the owner marks a draft ready, each account linked to a participant who pays or is paid in the suggested transfers SHALL get a notification that the tab is ready to settle up, except the account that marked it. It SHALL name the tab and show no amount, and SHALL use the recipient's Payments settings.

#### Scenario: Debtors and creditors
- **GIVEN** a draft where Sam owes Priya 500 cents and Jo is in no suggested transfer
- **WHEN** the owner, Maya, marks it ready
- **THEN** Sam and Priya are notified, and Jo and Maya are not

#### Scenario: Net zero with transfers left
- **GIVEN** simplified payments is off, Ana owes Sam 1000 cents, and Sam owes Ben 1000 cents
- **WHEN** the tab is marked ready
- **THEN** Sam is notified although Sam's balance is zero

#### Scenario: No account
- **WHEN** a guest or invited participant is in a suggested transfer on a tab marked ready
- **THEN** no notification or email is created for them

#### Scenario: Channels off
- **GIVEN** Sam turned off email for payments
- **WHEN** a tab Sam owes on is marked ready
- **THEN** Sam gets the in-app notification and no email

### Requirement: Returning to draft retires ready notifications
When a tab goes back to draft, its ready notifications SHALL be marked read. Each later time it is marked ready SHALL notify again.

#### Scenario: Back to draft and ready again
- **GIVEN** Sam has an unread ready notification for "Banff trip"
- **WHEN** the owner moves it to draft and marks it ready again
- **THEN** the first notification is read, Sam has one new unread one, and Sam is emailed again if email is on

## MODIFIED Requirements

### Requirement: Notification emails

A notified tab event SHALL send one email to the recipient's account email address, from the same address and through the same delivery as Tab's other emails, in plain text and HTML. It SHALL name the actor and the tab, say what happened with the same wording as the in-app notification, show the payment's amount for a payment, link to the tab (to its claim requests for a pending claim request, to its Settle up tab for a payment or a tab that is ready), and link to the notification settings. It SHALL NOT show anyone's email address. A failed send SHALL NOT fail the action that caused it. Nobody SHALL be emailed about their own action. People added to a tab by email invitation or as a guest SHALL NOT get a notification email, and the invitation email is unchanged. Release emails are specified by the `release-notes` capability.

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

### Requirement: Opening a notification marks it read and goes to its tab

Opening a notification SHALL mark it read and take the recipient to what it is about:

- a pending claim request opens the tab's claim requests section;
- a payment opens the tab's payments section;
- a tab that is ready to settle up opens the tab's payments section;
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
