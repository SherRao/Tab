# privacy-policy Specification

## Purpose
Tells anyone, signed in or not, what Tab stores about people, who can see it, and which outside
companies handle it.

## Requirements

### Requirement: Public privacy page

The system SHALL serve a privacy page at `/privacy` that anyone can read without signing in. It SHALL state what Tab stores, why, who can see it, which outside companies handle it, which cookies it sets, how long data is kept, what people can do about their data, and how to get in touch.

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor opens `/privacy`
- **THEN** the page renders with the shared header and footer and no redirect to sign-in

#### Scenario: Claims match the product

- **WHEN** the page describes a capability such as deleting an account or exporting data
- **THEN** it says so only if the product offers it, and otherwise says it is not available yet

### Requirement: Privacy link in footers

Both the app footer and the landing footer SHALL link to `/privacy`.

#### Scenario: Footer link

- **WHEN** a visitor views any page with either footer
- **THEN** a "Privacy" link to `/privacy` is shown

### Requirement: Privacy page covers notifications

The privacy page SHALL say that Tab keeps in-app notifications and each person's notification settings, that it emails people about activity in their tabs unless they turn that off, that Resend delivers those emails (to the account's email address, with the tab's name, the other person's display name, and for a payment its amount), that notifications are removed with their tab, and where the settings are. It SHALL also say that Tab tells people about its own updates in the app, sends update emails only to people who turn them on, that Resend delivers those (to the account's email address, with no information about their tabs), and that update notifications are removed with the account. Its "last updated" date SHALL change with it.

#### Scenario: Notification disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** the page lists notifications and notification settings among what Tab keeps, names notification emails among what Resend delivers, and tells signed-in people they can turn either channel off on their account page

#### Scenario: Update disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** the page says update emails are sent only to people who turn them on, names them among what Resend delivers, and says they carry nothing about anyone's tabs

### Requirement: Privacy page covers finding people

The privacy page SHALL say what signed-in people can find an account by (part of a username, the start of a word in a display name, or the exact email address), that people who share a tab are matched more loosely and suggested to each other, and that results show the username, display name, and picture but never the email. Its "last updated" date SHALL change with it.

#### Scenario: Search disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** the page names display names among what accounts can be found by and says people who share a tab are suggested to each other

### Requirement: Privacy page covers the operator's admin view

The privacy page's "Who can see it" section SHALL say that whoever runs Tab has a private admin view, reached only by
them, that lists every tab (name, owner's username, link, counts of people and receipts, total) and every account
(display name, username, email, when it joined, whether it's signed in on any device, whether Google is connected,
number of tabs), and shows overall counts. Its "last updated" date SHALL change with it.

#### Scenario: Admin view disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** "Who can see it" says the operator can list and open every tab and can list every account, and names what
  each list shows, including account emails

### Requirement: Privacy page covers payment handles
The privacy page SHALL list payment handles among what Tab keeps, say that they are shown only to a signed-in person who owes their owner money on a tab, say that Tab does not verify them or move money, and say how to remove them. Its "last updated" date SHALL change with it.

#### Scenario: Handle disclosure
- **WHEN** a visitor reads `/privacy`
- **THEN** the page names payment handles, who can see them, and that they can be removed on the account page

### Requirement: Privacy page covers account deletion

The privacy page SHALL say what deleting an account removes (the account, its sign-in links, its connected Google account, its payment handles, and its notifications) and what remains on other people's tabs (guest names, and payments with no recorder). It SHALL say that the account's tabs must be handed over or deleted first.

#### Scenario: Deletion is described

- **WHEN** a signed-out visitor reads the privacy page
- **THEN** it says that deleting an account removes the items above, that tabs it owns must be handed over or deleted first, and that guest names and payment amounts stay on other tabs

### Requirement: Privacy page covers uploaded pictures

The privacy page SHALL say that Tab keeps a picture a person uploads, cropped and shrunk with its hidden details such as location removed; that Vercel Blob stores it; that Tab serves it itself, so viewers' browsers don't contact the storage; that anyone who can open a tab with that person, or has the picture's address, can see it; and that replacing or removing it, or deleting the account, deletes it. Its "last updated" date SHALL change with it.

#### Scenario: Upload disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** the page lists uploaded pictures among what Tab keeps, names Vercel Blob as holding them, and says who can see them and how they are removed
