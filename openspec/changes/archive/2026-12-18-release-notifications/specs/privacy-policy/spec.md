# Spec Delta

## MODIFIED Requirements

### Requirement: Privacy page covers notifications

The privacy page SHALL say that Tab keeps in-app notifications and each person's notification settings, that it emails people about activity in their tabs unless they turn that off, that Resend delivers those emails (to the account's email address, with the tab's name, the other person's display name, and for a payment its amount), that notifications are removed with their tab, and where the settings are. It SHALL also say that Tab tells people about its own updates in the app, sends update emails only to people who turn them on, that Resend delivers those (to the account's email address, with no information about their tabs), and that update notifications are removed with the account. Its "last updated" date SHALL change with it.

#### Scenario: Notification disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** the page lists notifications and notification settings among what Tab keeps, names notification emails among what Resend delivers, and tells signed-in people they can turn either channel off on their account page

#### Scenario: Update disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** the page says update emails are sent only to people who turn them on, names them among what Resend delivers, and says they carry nothing about anyone's tabs
