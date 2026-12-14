# Spec Delta

## MODIFIED Requirements

### Requirement: Header menu opens the account page

For a signed-in viewer, the site header SHALL show their profile picture in place of the "My tabs" and "Sign out" links. Activating it SHALL open a menu that starts with their display name and @username, then their notifications section, then My tabs, Account, and Sign out. A signed-out viewer SHALL see the Sign in link instead, except on the sign-in and signup pages themselves.

#### Scenario: Signed-in viewer opens the menu

- **WHEN** a signed-in user activates their picture in the header
- **THEN** a menu shows their display name and @username, their notifications section, then My tabs (to `/tabs`), Account (to `/account`), and Sign out

#### Scenario: Signed-out viewer

- **WHEN** a signed-out visitor views any page other than sign-in or signup
- **THEN** the header shows the Sign in link and no picture menu
