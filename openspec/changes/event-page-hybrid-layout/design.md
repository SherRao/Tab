# Design

## Context

`src/app/(app)/e/[token]/page.tsx` loads everything and renders receipts in the left column and
an `<aside>` with `ViewerSummary`, `BalanceList`, `ClaimRequests`, `PaymentsPanel`, and Groups.
`BalanceList` and `PaymentsPanel` each wrap themselves in a `SectionCard`; the page wraps
`GroupManager` in one. `PaymentEditor` is a modal, and `PaymentsPanel` holds its open state.

There is no schema change and no change to who can read or write what.

## Goals / Non-Goals

**Goals:**

- Section contents keep their current markup and styling.
- Switching tabs is instant and sends no request.

**Non-Goals:**

- A general tabs primitive in `ui/`. Only this page needs one.

## Decisions

**1. Tabs switch on the client and keep their state in the URL.**
The page passes the three sections to a client component, `event-tabs.tsx`, as nodes. It reads
`view` with `useSearchParams` and renders the matching one. The page is rendered per request, so
the server already renders the tab a link names.

Each tab is a `Link` with a real `href`. Its `onNavigate` cancels the navigation and calls
`window.history.pushState`, which Next.js feeds back into `useSearchParams`. Back works, and
opening a tab in a new browser tab works too. Selecting the current tab adds no history entry.

Plain links were rejected: each click would rerun every query on the page, with no loading state
to show meanwhile. The sections are already sent on every visit today, so passing all three costs
nothing extra.

**2. Unselected sections are unmounted, not hidden.**
A hidden section could keep a modal open: pressing Back with the payment editor open would hide
the dialog but leave the page's scroll locked. Unmounting closes it. An open balance breakdown
also closes when its tab is left.

**3. The tabs are a `nav`, not a `tablist`.**
They are links that change the URL, so the selected one gets `aria-current="page"`. `role="tab"`
would promise arrow-key behavior.

**4. Tab links carry only `view`.**
Redirects from actions and sign-in carry no `view`, so they land on Balances. That is where
adding people and claiming a guest happen. `ClaimButton` needs no change.

**5. One card, with the tabs where the headings were.**
`EventTabs` renders one `paper-card` with `SectionCard`'s margin and padding. `BalanceList` and
`PaymentsPanel` stop wrapping themselves in `SectionCard`. Putting tabs above the three existing
cards was rejected: each heading would repeat the selected tab right under it. Each section keeps
a visually hidden `h2`, so heading navigation still works.

**6. Your move opens its own payment editor.**
`payment/mark-as-paid-button.tsx` is a client component that holds the open state for one
transfer and renders `PaymentEditor`. `YourMove` stays a server component, and `PaymentsPanel`
keeps its own editor state. A shared provider was rejected: the editor is a modal, so nothing
depends on where it renders.

Every row gets the button. `payments-access.ts` lets a linked viewer record any payment they send
or receive, and each row is one or the other. The server still checks every write.

**7. The summary is driven by transfers, not by the net alone.**
`viewerTransfers(transfers, participantId)` in `src/lib/viewer-transfers.ts` returns the viewer's
`outgoing` and `incoming` transfers. With simplified payments off, both can be non-empty, and the
net can be zero while both are. The amount still comes from `computeNetBalances`, as on `/tabs`.

**8. One grid, three children, for the phone order.**
The children are Your move, receipts, then claim requests and the tabs. On phones they stack in
that order. At `lg`, receipts take column 1 across both rows and the other two take column 2,
with `grid-rows-[auto_1fr]` so a long receipt list doesn't push them apart, and `gap-x-10` so an
anonymous viewer, who has no summary, gets no empty gap. This avoids rendering Your move twice.
On wide screens, keyboard focus reaches Your move before the receipts.

**9. Look and copy of the new parts.**
Only the tab row and Your move are new. Both use existing tokens and classes.

- **Tab row:** replaces `section-heading` and keeps its size, weight, and hairline rule. The
  selected tab is `text-foreground` with a 2px accent underline on the rule; the others are
  `text-stone-500`. Counts are small mono `text-stone-500` digits, not badges. Tabs use the same
  focus ring as `chip`.
- **Your move:** the same `paper-card` and padding as Your balance, with no accent border. The
  heading becomes an `h2` with the same look. Rows use the Settle up row's avatar, amount, dashed
  divider, and `btn-ghost btn-sm` button, but the button sits beside the amount to keep the card
  short. When a name leaves no room, the amount and button wrap to the next line together. Only the amount in the sentence is colored, as now.

| Where | Copy |
|---|---|
| Heading | Your move |
| No transfers | You're all settled |
| One direction | unchanged: "You owe {amount} to {count} people", "You get back {amount} from {count} people" |
| Both, net not zero | Overall, you owe {amount} / Overall, you get back {amount} |
| Both, net zero | You come out even once these are paid |
| Row, outgoing (listed first) | Pay {name} |
| Row, incoming | {name} pays you |
| Owner, pending claims | 1 claim request to review / {count} claim requests to review |
| Not on the tab | unchanged: You're not in this tab yet |

## Risks / Trade-offs

- [After a payment is saved, Back could show the page as it was before] → Task 3.3 checks this.
- [Settle up is one click away for someone who isn't in a transfer] → The tab shows its count.
- [A tab with many payments still has a long Settle up section] → Accepted: history keeps its
  current look, and it no longer pushes Groups down.
- [The in-flight `notifications` change links to `#payments` on a card this change removes] →
  Task 3.2 updates that plan to `?view=settle`. Its `#claims` link works as planned.
