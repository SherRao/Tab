# authentication Specification

## Purpose
Defines how people sign in to Tab and stay signed in: the emailed magic link,
Google sign-in, the signup step a new account goes through, and sessions.

## Requirements

### Requirement: Sign in with an emailed link

A visitor SHALL be able to request a sign-in link at `/signin` by entering an email address. The link SHALL work once and expire after 15 minutes. The page SHALL respond the same way whether or not the address has an account. Links per address SHALL be limited to 5 in 15 minutes; requests over the limit send nothing but get the same response.

#### Scenario: Existing account follows the link

- **WHEN** a person with an account follows an unused sign-in link within 15 minutes
- **THEN** they are signed in and sent to the page they started from, or to `/tabs`

#### Scenario: Used or expired link

- **WHEN** a person follows a sign-in link that was already used or is older than 15 minutes
- **THEN** they are not signed in and `/signin` says the link expired

#### Scenario: Already signed in

- **WHEN** a signed-in person opens `/signin` without an error to show
- **THEN** they go on to the page they were headed to, or to `/tabs`

#### Scenario: Unknown address

- **WHEN** a visitor requests a link for an address with no account
- **THEN** the page shows the same "check your inbox" response as for an existing account

### Requirement: Email sign-in is always available

Every account SHALL be able to sign in with a link sent to its email, whatever other sign-in methods it has connected.

#### Scenario: Account that signed up with Google

- **WHEN** a person who created their account with Google requests a link at their account's email
- **THEN** the link signs them in to that same account

### Requirement: A new account chooses a username and picture

A person signing in for the first time, by link or Google, SHALL reach `/auth/signup` to choose a username, a display name, and an optional picture before an account is created. The page SHALL show the email the account will use. No account SHALL exist until the form is submitted. Submitting the form SHALL create the account with the chosen picture, or the generated picture when none is chosen, sign the person in, and take them to their destination.

#### Scenario: First sign-in by link

- **WHEN** a person follows a sign-in link for an address with no account
- **THEN** they reach `/auth/signup`, and submitting a valid username and display name creates the account, signs them in, and takes them to their destination

#### Scenario: Username already taken

- **WHEN** a person submits a username another account has
- **THEN** no account is created, the page says the username is taken or not allowed, and they can try another without requesting a new link

#### Scenario: Abandoned signup

- **WHEN** a person reaches `/auth/signup` and leaves without submitting
- **THEN** no account is created

### Requirement: Invite links connect the person to the participant

An invitation email's link SHALL sign the person in, creating an account through the signup step if needed, and SHALL link their account to the invited participant, unless that participant is already linked to another account or the account already has a participant in that tab. In those cases the person is still signed in, and the event page reports it as the `events` capability describes.

#### Scenario: Invited person who uses Google elsewhere

- **WHEN** a person whose account was created with Google follows an invitation sent to that account's email
- **THEN** they are signed in to that account and linked to the invited participant

### Requirement: Signing in with an invited email connects the person to the participant

Signing in by any method SHALL link the account to every invited participant added with its email address. A signed-in person who opens a tab where their email has a pending invitation SHALL be linked there too. A guest who has an email on file but was never invited SHALL NOT be linked. An account that already has a participant in that tab SHALL NOT be linked to a second one, and sign-in SHALL still succeed.

#### Scenario: Invite link expired

- **WHEN** a person invited as dana@example.com signs in with that address after the invitation link has expired
- **THEN** they are linked to the invited participant, with the same balance as before

#### Scenario: Invited while already signed in

- **WHEN** a signed-in person opens a tab that invited their email address after they signed in
- **THEN** they are linked to the invited participant and can make changes

#### Scenario: Different email

- **WHEN** a person signs in with an address other than the invited one, without using the invitation link
- **THEN** the invited participant stays invited

### Requirement: Accepting an invitation keeps the participant's money

Linking an invited participant SHALL leave their item assignments, payments, and balance unchanged. An invitation link SHALL expire like a sign-in link.

#### Scenario: New person joins from an invitation

- **WHEN** a person with no account follows an invitation within 15 minutes and finishes signup
- **THEN** the invited participant is linked to their new account, with the same balance as before

#### Scenario: Expired invitation

- **WHEN** a person follows an invitation link more than 15 minutes after it was sent
- **THEN** they are not signed in or linked by it, and `/signin` says the link expired

### Requirement: Sessions

Signing in by any method SHALL start a session that ends after 30 days without use. Opening any page while signed in SHALL restart the 30 days, counted to within a day. Signing out SHALL end the current session. Signing out of other sessions SHALL end every other session of the account, whatever method started it.

#### Scenario: Regular use

- **WHEN** a person signs in and opens Tab every couple of weeks
- **THEN** they stay signed in past 30 days without signing in again

#### Scenario: 30 days without use

- **WHEN** a signed-in person doesn't open Tab for more than 30 days
- **THEN** their next request is signed out

#### Scenario: Sign out after Google sign-in

- **WHEN** a person who signed in with Google signs out
- **THEN** that session ends and the next request is signed out

#### Scenario: Mixed methods

- **WHEN** a person signed in by link on one device and by Google on another signs out other sessions from the first
- **THEN** the Google session ends and the first device stays signed in

### Requirement: Continue with Google

When Google sign-in is configured, `/signin` SHALL offer "Continue with Google". When it is not configured, the button SHALL NOT be shown and the email link SHALL work as before.

#### Scenario: Configured

- **WHEN** a visitor opens `/signin` on a deployment with Google sign-in configured
- **THEN** the page offers "Continue with Google" and the email link form

#### Scenario: Not configured

- **WHEN** a visitor opens `/signin` on a deployment without Google sign-in configured
- **THEN** the page shows only the email link form

### Requirement: Returning Google user

A Google account that is already connected to a Tab account SHALL sign in to that account, recognized by Google's account id, even if its Google email has changed since it was connected.

#### Scenario: Same Google account again

- **WHEN** a person whose Google account is connected continues with Google
- **THEN** they are signed in to the same Tab account and sent to the page they started from, or to `/tabs`

#### Scenario: Google email changed

- **WHEN** a person changed their Google account's email after connecting it, then continues with Google
- **THEN** they are signed in to the same Tab account and no new account is created

### Requirement: New Google user signs up

A Google sign-in with a verified email that matches no account and no connected Google account SHALL go to the signup step, and the account created there SHALL use the Google email and be connected to that Google account.

#### Scenario: First Google sign-in

- **WHEN** a person with no Tab account continues with Google and Google reports their email as verified
- **THEN** they reach `/auth/signup` showing their Google email, and after choosing a username they are signed in to a new account connected to Google

#### Scenario: Next Google sign-in after signup

- **WHEN** that person later continues with Google
- **THEN** they sign straight in to the same account without the signup step

### Requirement: Verified Google email joins the existing account

A Google sign-in whose verified email matches an existing account's email SHALL connect that Google account to the existing account and sign in to it, without creating a second account. If that account already has a different Google account connected, it SHALL sign in and leave that connection as it is. Emails SHALL be compared case-insensitively.

#### Scenario: Magic-link account adds Google

- **WHEN** a person whose account uses `Sam@Example.com` continues with a Google account whose verified email is `sam@example.com`
- **THEN** they are signed in to their existing account, which is now connected to Google, and no new account exists

#### Scenario: Account already connected to another Google account

- **WHEN** a person whose account is connected to one Google account continues with a different one whose verified email is the account's email
- **THEN** they are signed in to their account, and the Google account connected before stays the connected one

### Requirement: Unverified Google email is refused

A Google sign-in whose email Google does not mark as verified, and whose Google account is not already connected, SHALL neither sign in, connect to an existing account, nor create one. `/signin` SHALL explain that the email is unverified and offer the email link.

#### Scenario: Unverified email matches an account

- **WHEN** someone continues with a Google account whose unverified email matches an existing account
- **THEN** they are not signed in, the existing account is not connected to that Google account, and `/signin` shows the unverified-email message

#### Scenario: Unverified email with no account

- **WHEN** someone continues with a Google account whose email is unverified and matches no account
- **THEN** no account is created and `/signin` shows the unverified-email message

### Requirement: Failed or cancelled Google sign-in

If the Google step is cancelled, fails, or comes back without the request this browser started, the person SHALL NOT be signed in and SHALL return to `/signin`, with an error unless they cancelled.

#### Scenario: Cancelled at Google

- **WHEN** a person cancels on Google's consent screen
- **THEN** they return to `/signin` signed out, with no error

#### Scenario: Forged or stale callback

- **WHEN** a Google callback arrives whose state does not match the one this browser started, or after the 10-minute window
- **THEN** nobody is signed in and `/signin` shows that Google sign-in failed

### Requirement: Sign-in and invitation emails

Sign-in links and invitations SHALL be emailed with both a plain-text and an HTML version. When no email provider is configured, as in local development, the email, including its link, SHALL be written to the server log instead of being sent.

#### Scenario: Local development

- **WHEN** a person requests a sign-in link on a server with no email provider configured
- **THEN** the link is printed in the server log and no email is sent

#### Scenario: Sign-in email can't be sent

- **WHEN** the email provider rejects a sign-in email
- **THEN** `/signin` says the link couldn't be sent, whether or not the address has an account

### Requirement: Signup offers an optional payment handle
The signup form SHALL offer one optional payment handle, for both emailed-link and Google signups, and SHALL say that people who owe the user money on a tab can see it. A filled handle SHALL follow the same per-service and card-number rules as the account page, and SHALL be saved together with the new account: both or neither.

#### Scenario: Handle entered
- **WHEN** a new person submits the form with Interac e-Transfer and `sam@example.com`
- **THEN** the account is created with that handle, and the account page lists it

#### Scenario: Left blank
- **WHEN** the handle and any service name are blank
- **THEN** the account is created with no handle, whichever service is selected

#### Scenario: Invalid handle
- **WHEN** the person submits `not an email` for Interac
- **THEN** no account is created, the page says what Interac takes, and the same sign-in link still works for a corrected submission

#### Scenario: Service name without a handle
- **WHEN** the person picks "Other", enters a service name, and leaves the handle blank
- **THEN** no account is created and the page asks for both

#### Scenario: Email already has an account
- **WHEN** the signup finds that its email already has an account
- **THEN** the person is signed in to it and its handles are unchanged

### Requirement: A rejected signup form keeps what was entered
When the signup form is rejected for any field, the page SHALL say why and SHALL show the username, display name, picture, payment service, service name, and handle as submitted. The entered values SHALL NOT appear in the page's address.

#### Scenario: Username taken
- **WHEN** a person fills in every field and the username belongs to another account
- **THEN** the page says so, and every field still holds what they entered

#### Scenario: Handle not in the address
- **WHEN** a signup is rejected for its handle
- **THEN** the address contains neither the handle nor the service name
