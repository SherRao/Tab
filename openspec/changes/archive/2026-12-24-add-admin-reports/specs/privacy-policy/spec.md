## ADDED Requirements

### Requirement: Privacy page covers the operator's admin view

The privacy page's "Who can see it" section SHALL say that whoever runs Tab has a private admin view, reached only by
them, that lists every tab with its name, its owner's username, its link, and counts of its people and receipts and
its total, and shows overall counts of accounts and tabs. Its "last updated" date SHALL change with it.

#### Scenario: Admin view disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** "Who can see it" says the operator can list and open every tab, and names what that list shows
