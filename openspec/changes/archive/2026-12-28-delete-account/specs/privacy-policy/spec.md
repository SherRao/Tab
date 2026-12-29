# Spec Delta

## ADDED Requirements

### Requirement: Privacy page covers account deletion

The privacy page SHALL say what deleting an account removes (the account, its sign-in links, its connected Google account, its payment handles, and its notifications) and what remains on other people's tabs (guest names, and payments with no recorder). It SHALL say that the account's tabs must be handed over or deleted first.

#### Scenario: Deletion is described

- **WHEN** a signed-out visitor reads the privacy page
- **THEN** it says that deleting an account removes the items above, that tabs it owns must be handed over or deleted first, and that guest names and payment amounts stay on other tabs
