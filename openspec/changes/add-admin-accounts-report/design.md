# Design

## Context

See proposal.md for why. `getAdminTabsPage`, `tabsReport`, and `parsePaging` already page a table through the signed
admin API; the Accounts report follows them.

## Goals / Non-Goals

**Goals:** one more report in the existing shape, whose figures agree with the Overview and with `/tabs`.

**Non-Goals:** any change to the contract, signing, or who can call the API.

## Decisions

- **Active matches the Overview.** An account is active when it has an unexpired session, the same test
  `getAdminOverviewCounts` uses, so the two reports can't disagree.
- **Tabs matches `/tabs`.** The count is the distinct tabs the account owns or is linked to as a participant, which is
  what that person sees on their own list. Counting only participants would miss a tab whose owner isn't on it.
- **Google is a yes or no.** The Google account's own email is stored but not sent: it's often a second address, and
  the owner asked only for the account's.
- **One query per page.** `users` left-joined to its Google identity (at most one per account, by unique index), with
  the active flag and tab count as subqueries, ordered `created_at desc, id desc`, reading `limit + 1` rows for
  `hasMore`.
- **Emails are plain text cells.** The panel links only to the project's own origin, so a `mailto:` would show as text
  anyway.

No schema change or migration. The only access change is the one in the proposal: account emails become readable to a
holder of the admin secret.

## Risks / Trade-offs

- [A leaked secret now exposes every account's email] → Production-only, rotatable, and requests expire after five
  minutes. Accepted by the owner.
- [The privacy page could lag what the report shows] → Both change together, and the spec lists the fields.
