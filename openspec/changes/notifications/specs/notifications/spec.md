# Spec Delta

## Purpose

Tells a signed-in person, inside the app, when something in a tab happened
to them or is waiting on them: they were added, a claim needs their answer
or was answered, or a payment involving them was recorded.

## ADDED Requirements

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

A claim request notification SHALL count as waiting on the owner while the claim is pending, whether or not it has been read. When the claim is approved or denied, from any page or device, its notification SHALL stop waiting and SHALL be marked read.

#### Scenario: Read but not answered

- **GIVEN** Maya has opened the notification for Sam's pending claim but hasn't decided it
- **WHEN** Maya loads any page with the header
- **THEN** the notification still counts toward Maya's header indicator and shows as waiting on Maya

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

When a payment is recorded, each account linked to its sender or recipient SHALL get a notification, except the account that recorded it. Guests and invited participants with no linked account SHALL get none. The notification SHALL show the payment's current amount in cents, formatted for display, and the other person's name. It SHALL say who recorded it when that wasn't the other person.

#### Scenario: Payer records a payment

- **GIVEN** Sam and Maya both have linked accounts in "Tofino weekend"
- **WHEN** Sam records paying Maya 2050 cents
- **THEN** Maya gets a notification that Sam paid them $20.50
- **AND** Sam gets no notification

#### Scenario: Owner records a guest's payment

- **GIVEN** Maya owns the tab, "Jo" is a guest, and Sam is linked
- **WHEN** Maya records Jo paying Sam 1000 cents
- **THEN** Sam gets a notification that Jo paid them $10.00, recorded by Maya
- **AND** nobody is notified for Jo

#### Scenario: Payment edited after the notification

- **GIVEN** Maya has a notification for Sam's 2050-cent payment
- **WHEN** Sam edits the payment to 2000 cents
- **THEN** the notification shows $20.00, and no new notification is created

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

### Requirement: Header flags notifications that need attention

For a signed-in user with any unread notification or any claim request waiting on them, the site header SHALL show a dot on their picture on every page that has the header. The picture menu's accessible name SHALL include that count. With none, the header SHALL look and read as it does without notifications. Signed-out visitors SHALL see no indicator.

#### Scenario: Unread and waiting

- **GIVEN** Maya has 2 unread notifications and 1 read claim request that's still pending
- **WHEN** Maya views any page with the header
- **THEN** Maya's picture shows a dot, and the picture menu's accessible name says Maya has 3 notifications

#### Scenario: Nothing new

- **GIVEN** all of Maya's notifications are read and no claim waits on Maya
- **WHEN** Maya views any page with the header
- **THEN** Maya's picture shows no dot, and the picture menu's accessible name is the plain account menu name

### Requirement: Picture menu shows the latest notifications

The picture menu SHALL show a notifications section with the 5 most recent notifications, newest first. Unread and waiting items SHALL be marked visibly and with text, not by color alone. The section SHALL offer "Mark all read" when anything is unread, and a link to the notifications page. With no notifications, it SHALL say there are none.

#### Scenario: More than five

- **GIVEN** Maya has 7 notifications
- **WHEN** Maya opens the picture menu
- **THEN** it lists the 5 newest and links to the notifications page

#### Scenario: None yet

- **GIVEN** a new account with no notifications
- **WHEN** they open the picture menu
- **THEN** the notifications section says there are none and offers no "Mark all read"

### Requirement: Notifications page lists recent notifications

A signed-in user SHALL be able to open `/notifications` to see their 50 most recent notifications, newest first, with the date of each and the same unread and waiting marks as the menu, plus "Mark all read". A signed-out visitor SHALL be sent to sign in and returned to `/notifications` afterward.

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor opens `/notifications`
- **THEN** they are sent to sign in, and after signing in they return to `/notifications`

#### Scenario: Listing

- **GIVEN** Maya has 60 notifications
- **WHEN** Maya opens `/notifications`
- **THEN** the 50 newest are listed, newest first, each with its date

### Requirement: Opening a notification marks it read and goes to its tab

Opening a notification SHALL mark it read and take the recipient to its tab:

- a pending claim request opens the tab's claim requests section;
- a payment opens the tab's payments section;
- anything else opens the tab's page.

Viewing the menu or the notifications page SHALL NOT by itself mark anything read.

#### Scenario: Opening a pending claim request

- **WHEN** Maya opens the notification for Sam's pending claim on "Tofino weekend"
- **THEN** it's marked read, and the tab's page opens at its claim requests section

#### Scenario: Opening a payment notification

- **WHEN** Maya opens the notification for Sam's payment
- **THEN** it's marked read, and the tab's page opens at its payments section

#### Scenario: Just looking

- **WHEN** Maya opens the picture menu and the notifications page without opening any notification
- **THEN** Maya's unread notifications stay unread

### Requirement: Mark all read

"Mark all read" SHALL mark every one of the recipient's notifications read. Claim requests still pending SHALL keep waiting on them.

#### Scenario: Mark all with a pending claim

- **GIVEN** Maya has 2 unread payment notifications and 1 unread pending claim request
- **WHEN** Maya chooses "Mark all read"
- **THEN** all 3 are read, and Maya's header still shows a dot with a count of 1 for the waiting claim
