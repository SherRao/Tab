## MODIFIED Requirements

### Requirement: Privacy page covers the operator's admin view

The privacy page's "Who can see it" section SHALL say that whoever runs Tab has a private admin view, reached only by
them, that lists every tab (name, owner's username, link, counts of people and receipts, total) and every account
(display name, username, email, when it joined, whether it's signed in on any device, whether Google is connected,
number of tabs), and shows overall counts. Its "last updated" date SHALL change with it.

#### Scenario: Admin view disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** "Who can see it" says the operator can list and open every tab and can list every account, and names what
  each list shows, including account emails
