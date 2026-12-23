# Spec Delta

## ADDED Requirements

### Requirement: Privacy page covers finding people

The privacy page SHALL say what signed-in people can find an account by (part of a username, the start of a word in a display name, or the exact email address), that people who share a tab are matched more loosely and suggested to each other, and that results show the username, display name, and picture but never the email. Its "last updated" date SHALL change with it.

#### Scenario: Search disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** the page names display names among what accounts can be found by and says people who share a tab are suggested to each other
