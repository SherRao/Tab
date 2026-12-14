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
