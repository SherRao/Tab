# notifications Specification

## Purpose
Tells a signed-in person, in the app and by email, when something in a tab
happened to them or is waiting on them: they were added, a claim needs their
answer or was answered, or a payment involving them was recorded. Each person
chooses, per kind of event, whether to hear about it in the app, by email,
both, or neither.

## Requirements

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

### Requirement: Being added to a tab notifies the account

When a signed-in user adds an existing account to a tab, either while creating the tab or later on its page, that account's owner SHALL get a notification naming who added them and the tab. Adding a person by email invitation or as a guest SHALL NOT create a notification.

#### Scenario: Added by username to an existing tab

- **GIVEN** Maya and Sam each have an account
- **WHEN** Maya adds Sam by username to "Tofino weekend"
- **THEN** Sam gets a notification that Maya added them to "Tofino weekend"

#### Scenario: Added while the tab is created

- **WHEN** Maya creates "Thursday dinner club" with Sam picked from account search
- **THEN** Sam gets a notification that Maya added them to "Thursday dinner club"
- **AND** Maya gets no notification for being added to the tab Maya created

#### Scenario: Invited by email

- **WHEN** Maya adds Priya to a tab by email invitation
- **THEN** no notification is created. Priya gets the invitation email as before

### Requirement: A claim request notifies the tab's owner

When a signed-in user asks to claim a guest in a tab, the tab's owner SHALL get a notification naming the requester, the guest, and the tab. A repeated request that the app ignores because the same request is already pending SHALL NOT create another notification. A tab with no owner SHALL produce no notification.

#### Scenario: Request on someone else's tab

- **GIVEN** Maya owns "Tofino weekend", which has a guest named "Sam"
- **WHEN** Sam, signed in, asks to claim "Sam"
- **THEN** Maya gets a notification that Sam asked to join "Tofino weekend" as "Sam"

#### Scenario: Duplicate request

- **GIVEN** Sam's request to claim "Sam" in "Tofino weekend" is still pending
- **WHEN** Sam submits the same request again
- **THEN** Maya still has one notification for it

### Requirement: Claim request notifications wait until decided

A claim request notification SHALL count as waiting on the owner while the claim is pending and its recipient still owns the tab, whether or not it has been read. When the claim is approved or denied, from any page or device, its notification SHALL stop waiting and SHALL be marked read.

#### Scenario: Read but not answered

- **GIVEN** Maya has opened the notification for Sam's pending claim but hasn't decided it
- **WHEN** Maya loads any page with the header
- **THEN** the notification still counts toward Maya's header indicator and shows as waiting on Maya

#### Scenario: Tab handed to someone else

- **GIVEN** Maya has a read notification for Sam's pending claim, and then hands "Tofino weekend" to Priya
- **WHEN** Maya loads any page with the header
- **THEN** the notification no longer waits on Maya or counts toward her bell

#### Scenario: Answered on the tab's page

- **GIVEN** Maya has an unread notification for Sam's pending claim
- **WHEN** Maya approves the claim on the tab's page
- **THEN** that notification is read and no longer counts toward Maya's header indicator

### Requirement: A decided claim notifies the requester

When the owner approves or denies a claim, the requester SHALL get a notification naming the tab and the guest, saying whether they were approved or denied.

#### Scenario: Approved

- **WHEN** Maya approves Sam's claim on "Sam" in "Tofino weekend"
- **THEN** Sam gets a notification that they're in "Tofino weekend" as "Sam"

#### Scenario: Denied

- **WHEN** Maya denies Sam's claim
- **THEN** Sam gets a notification that their request to join "Tofino weekend" as "Sam" was declined

### Requirement: A payment recorded by someone else notifies the people in it

When a payment is recorded, each account linked to its sender or recipient SHALL get a notification, except the account that recorded it. Guests and invited participants with no linked account SHALL get none. The notification SHALL show the payment's current amount in the tab's currency, formatted for display, and the other person's name. It SHALL say who recorded it when that wasn't the other person.

#### Scenario: Payer records a payment

- **GIVEN** Sam and Maya both have linked accounts in "Tofino weekend"
- **WHEN** Sam records paying Maya 2050 cents
- **THEN** Maya gets a notification that Sam paid them CA$20.50
- **AND** Sam gets no notification

#### Scenario: Owner records a guest's payment

- **GIVEN** Maya owns the tab, "Jo" is a guest, and Sam is linked
- **WHEN** Maya records Jo paying Sam 1000 cents
- **THEN** Sam gets a notification that Jo paid them CA$10.00, recorded by Maya
- **AND** nobody is notified for Jo

#### Scenario: Payment edited after the notification

- **GIVEN** Maya has a notification for Sam's 2050-cent payment
- **WHEN** Sam edits the payment to 2000 cents
- **THEN** the notification shows CA$20.00, and no new notification is created

#### Scenario: Payment deleted

- **WHEN** a payment with notifications is deleted
- **THEN** its notifications are gone

### Requirement: Nobody is notified about their own action

The system SHALL NOT create a notification whose recipient is the account that performed the action.

#### Scenario: Owner records a payment they received

- **GIVEN** Maya owns a tab and records a payment Maya received from Sam's linked participant
- **WHEN** the payment is saved
- **THEN** Sam gets a notification and Maya does not

### Requirement: Notifications are private to their recipient

A notification SHALL be visible only to its recipient. Only the recipient SHALL be able to open it or mark it read. A request that names another user's notification SHALL change nothing and reveal nothing about it.

#### Scenario: Opening someone else's notification

- **GIVEN** a notification belongs to Maya
- **WHEN** Sam, signed in, submits a request to open it by its id
- **THEN** it stays unread, and Sam is sent to Sam's notifications page with nothing about Maya's notification shown

### Requirement: Notifications follow their tab

Deleting a tab SHALL remove every notification about it. Notifications SHALL show the current name of the tab and of the people in them. When the account that acted has been deleted, the notification SHALL name them with a generic fallback.

#### Scenario: Tab deleted

- **GIVEN** Sam has a notification about "Tofino weekend"
- **WHEN** Maya deletes "Tofino weekend"
- **THEN** Sam's notification is gone

#### Scenario: Tab renamed

- **GIVEN** Sam has a notification about "Tofino weekend"
- **WHEN** Maya renames the tab to "Tofino 2026"
- **THEN** the notification names "Tofino 2026"

### Requirement: Header bell flags notifications that need attention

For a signed-in user, the site header SHALL show a bell button beside the picture menu on every page that has the header. When the user has any unread notification or any claim request waiting on them, the bell SHALL show a badge with that count (shown as "9+" above nine), and the button's accessible name SHALL include the count. With none, the bell SHALL show no badge and its accessible name SHALL be the plain notifications name. Signed-out visitors SHALL see no bell. The picture menu SHALL be unchanged.

#### Scenario: Unread and waiting

- **GIVEN** Maya has 2 unread notifications and 1 read claim request that's still pending
- **WHEN** Maya views any page with the header
- **THEN** the bell shows a badge of 3, and its accessible name says Maya has 3 notifications that need attention

#### Scenario: Nothing new

- **GIVEN** all of Maya's notifications are read and no claim waits on Maya
- **WHEN** Maya views any page with the header
- **THEN** the bell shows no badge, and its accessible name is the plain notifications name

#### Scenario: Signed out

- **WHEN** a signed-out visitor views any page with the header
- **THEN** no bell is shown

#### Scenario: One header panel at a time

- **GIVEN** the bell's panel is open
- **WHEN** the user opens the picture menu
- **THEN** the bell's panel closes

### Requirement: Bell panel shows the latest notifications

Activating the bell SHALL open a panel with the 5 most recent notifications, newest first. Unread and waiting items SHALL be marked visibly and with text, not by color alone. The panel SHALL offer "Mark all read" when anything is unread, and a link to the notifications page. With no notifications, it SHALL say there are none. The panel SHALL fit inside the viewport at a 390px width and work with the keyboard alone.

#### Scenario: More than five

- **GIVEN** Maya has 7 notifications
- **WHEN** Maya opens the bell
- **THEN** it lists the 5 newest and links to the notifications page

#### Scenario: None yet

- **GIVEN** a new account with no notifications
- **WHEN** they open the bell
- **THEN** the panel says there are none and offers no "Mark all read"

#### Scenario: Turned off in the app

- **GIVEN** Maya turned off in-app payment notifications and Sam records a payment to her
- **WHEN** Maya opens the bell
- **THEN** that payment isn't listed and doesn't count toward the badge

### Requirement: Notifications page lists recent notifications

A signed-in user SHALL be able to open `/notifications` to see their 50 most recent notifications, newest first, with the date of each and the same unread and waiting marks as the bell panel, plus "Mark all read" and a link to the notification settings. A signed-out visitor SHALL be sent to sign in and returned to `/notifications` afterward.

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor opens `/notifications`
- **THEN** they are sent to sign in, and after signing in they return to `/notifications`

#### Scenario: Listing

- **GIVEN** Maya has 60 notifications
- **WHEN** Maya opens `/notifications`
- **THEN** the 50 newest are listed, newest first, each with its date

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

### Requirement: Mark all read

"Mark all read" SHALL mark every one of the recipient's notifications read. Claim requests still pending SHALL keep waiting on them.

#### Scenario: Mark all with a pending claim

- **GIVEN** Maya has 2 unread payment notifications and 1 unread pending claim request
- **WHEN** Maya chooses "Mark all read"
- **THEN** all 3 are read, and Maya's bell still shows a badge of 1 for the waiting claim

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
