# Spec Delta

## ADDED Requirements

### Requirement: Privacy page covers notifications

The privacy page SHALL say that Tab keeps in-app notifications and each person's notification settings, that it emails people about activity in their tabs unless they turn that off, that Resend delivers those emails (to the account's email address, with the tab's name, the other person's display name, and for a payment its amount), that notifications are removed with their tab, and where the settings are. Its "last updated" date SHALL change with it.

#### Scenario: Notification disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** the page lists notifications and notification settings among what Tab keeps, names notification emails among what Resend delivers, and tells signed-in people they can turn either channel off on their account page
