# Design

## Context

See proposal.md for motivation. What shapes the approach today:

- `NewExpenseFlow` already turns a `ReceiptDraft` into the editor's `initial`
  state. Only where the draft comes from has to change.
- `scan-receipt.tsx` does everything in the browser. There is no upload path.
- Server Actions accept 1 MB bodies by default. Vercel Functions accept 4.5 MB.
- Azure's free tier allows 500 pages a month, 4 MB per file, and 1 request per
  second. Reading is asynchronous: POST the image, poll for the result, and
  optionally DELETE it. Azure otherwise keeps both for 24 hours, and asks
  callers to poll no more than once every 2 seconds.

## Goals / Non-Goals

**Goals:**

- Keep Azure behind one file, so another provider can replace it.
- Make the mapping from Azure's fields to a draft pure and fixture-tested.
- Make a runaway bill impossible on the free tier and bounded on a paid one.

**Non-Goals:**

- A provider interface or registry. There is one provider; the `ReceiptDraft`
  type is the seam.
- Background jobs or a queue. A scan is one request the person waits on.

## Decisions

### D1: Flow

```
browser                    Tab server                          Azure
-------                    ----------                          -----
shrink to color JPEG
scanReceiptAction -------> session? may edit the tab? JPEG, size ok?
                           reserve a scan (D5)
                           POST analyze ---------------------> 202 + result URL
                           poll every 2 s or more -----------> result
                           DELETE result --------------------> 204
                           map to ReceiptDraft (D4)
editor, for review <------ { ok: true, draft }
```

### D2: A Server Action carries the photo

`scanReceiptAction(token, formData)` follows the existing write pattern:
`requireSession()`, `requireEditableEvent(token)` (the check saving an expense
uses), and return `toActionResult(...)` with an `ActionError` code for anything a person can
reach. The currency comes from the event, never from the client.

The body limit is raised with `experimental.serverActions.bodySizeLimit: "2mb"`.
This applies to every action, so the limit stays as low as a legible photo
allows. The new-expense page also sets `maxDuration = 60`, which Next.js applies
to the actions used on it, so the host doesn't cut off a 30-second read.

*Alternative: a route handler.* It would avoid the global limit but needs its
own session, error, and cross-site request handling, which actions already have.

### D3: Image preparation

`preprocessReceiptImage` keeps `computeTargetSize` but drops the grayscale and
contrast steps, which were tuned for Tesseract. It returns a color JPEG with a
longest edge of 2400 px, lowering the quality until it is at most 1.5 MB.
Drawing to a canvas also strips photo metadata such as GPS location.

The server checks the size and the JPEG signature again and never trusts the
client's file type.

### D4: Mapping to a draft

`src/lib/receipt-draft.ts` is pure: Azure's `documents[0].fields` and a currency
go in, a `ReceiptDraft` comes out. `ReceiptDraft` moves here and gains
`merchant`, `occurredOn`, `occurredTime`, and a `quantity` per item. `confidence` is dropped, since nothing
reads it.

- **Amounts.** Azure sends JSON numbers (`12.34`). Each goes through
  `toCents(String(amount), currency)`, which works on the digits, so no float
  math happens. An amount with more decimals than the currency has is left out
  rather than rounded: `1.2` on a yen tab is probably a misread `1,200`, and a
  blank is easier to notice than 1 yen.
- **Line amount.** `TotalPrice`; otherwise `Price` times a whole `Quantity`;
  otherwise `Price` if there is no quantity; otherwise the line is dropped.
- **Dropped lines.** Zero or negative amounts, since Tab can't store negatives.
  The mismatch warning then shows the gap.
- **Quantity.** Filled only for whole numbers from 2 to 999; anything larger is
  more likely a product code. With no units assigned, `buildItemShares` still
  splits the line equally, so nobody's share changes.
- **Tax.** `TotalTax`, otherwise the sum of `TaxDetails[].Amount`.
- **Tax already in the prices.** If there is tax, and items plus tip equal the
  total exactly, tax is left blank. This widens today's 消費税 rule to any
  tax-inclusive receipt, such as European VAT.
- **Date.** Azure's `valueDate`, with two checks, because a wrong date is easier to
  miss than a blank one. In live tests Azure used the receipt's country to read
  `04/07/2026` (UK) and `07/04/2026` (US) correctly, but turned `04/07/26` into
  2004-07-26 with 0.995 confidence. So:
  - A day after today is left out. "Today" allows for a merchant 14 hours ahead
    of UTC.
  - Three short numbers (`04/07/26`) ignore `valueDate`. Each order (day, month,
    or year first) is tried, and the date is filled only if exactly one falls in
    the last year.
  - Any other date printed without its full year (`令和8年7月4日`) is used only if it
    falls in the last year.
- **Time.** `valueTime` without its seconds, and only with a date. Azure gives no
  value for times such as `19時42分`, so those stay blank.
- **Text.** Whitespace is collapsed, then cut to the save limits: description
  200 characters, item name 100, 200 items. The save action's limits move beside
  `MAX_AMOUNT_CENTS` so both read the same numbers. An item with no description keeps
  its amount and gets a blank name.
- **Usable** means at least one item or a total, as now.

*Alternative: use Azure's confidence scores to blank weak fields.* There is no
data yet to pick a threshold (the misread date above scored 0.995), and the totals check plus review already covers
the main risk.

### D5: Scan limits

A new table, `receipt_scans` (`id`, `userId` nullable with `ON DELETE SET NULL`,
`createdAt`, indexed on `createdAt`), holds one row per scan. `scan-limits.ts`
reserves a scan in a transaction: take an advisory lock, count the user's rows in
the last 24 hours and all rows this UTC month, and insert only if both are under
the cap. The lock stops two simultaneous scans from both taking the last slot.

- If Azure never accepted the photo, the row is deleted, so an outage doesn't use
  up anyone's allowance.
- Rows from before the previous month are purged on reserve, the same way
  `purgeStaleAuthTokens` works.
- `RECEIPT_SCAN_DAILY_LIMIT` sets the per-person cap: unset means 20, a whole
  number of 1 or more replaces it, and `off` turns it off. Any other value,
  including `0`, falls back to 20, so a typo never removes the cap.
- `RECEIPT_SCAN_MONTHLY_LIMIT` replaces the monthly 500, for a paid tier. It has
  no `off`, because it is what bounds the bill. Invalid values fall back to 500.
- Rows are recorded the same way while the per-person cap is off, so the monthly
  count stays right and turning the cap back on works at once.

*Alternative: a switch in the app.* Tab has no operator role or admin screen,
and one setting doesn't justify adding them. The cost is that a change needs a
redeploy on Vercel.

*Alternative: rely on Azure's quota alone.* One person could then use up
everyone's month, and a paid tier would have no ceiling.

### D6: The Azure client is plain `fetch`

`src/lib/azure-receipt.ts` makes three REST calls against API version
`2024-11-30` and model `prebuilt-receipt`. That doesn't justify an SDK
dependency.

- `receiptScanEnabled()` is true when `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT` and
  `AZURE_DOCUMENT_INTELLIGENCE_KEY` are both set, like `googleEnabled`.
- The result URL Azure returns must have the configured endpoint's origin before
  the key is sent to it, and redirects are refused, since `fetch` would forward
  the key header to the new host.
- One 30-second limit covers the submit and the polling. Each poll waits the
  `Retry-After` time or 2 seconds, whichever is longer. A 429 or 5xx while
  polling is waited out like a result that isn't ready, because the free tier
  allows only one poll per second across everyone.
- A 429 on submit is retried once after its wait. A second one becomes
  `scan_busy`, as does a wait that doesn't fit in the 30 seconds: the free tier
  can ask for almost a minute.
- Microsoft's error reference doesn't list the reply for a used-up monthly
  quota. Other services on the same gateway send a 403 whose message says "Out of
  call volume quota", so a 403 or 429 that mentions a quota counts as one. If
  Azure words it differently, people see `scan_unavailable` instead.
- Once Azure has accepted a photo, the DELETE always runs, including after a
  failure or timeout. A 429 is retried once if its wait fits in the delete's own
  5 seconds. If it still fails, Tab logs the status only, and Azure's 24-hour
  deletion is the backstop.
- Photos, results, and the key are never logged.

### D7: Errors

New codes in `action-errors.ts`, with copy in `content/en/expense.ts`:
`scan_photo_invalid`, `scan_daily_limit`, `scan_monthly_limit`, `scan_busy`,
`scan_unavailable`. `scan-receipt.tsx` shows them in its existing `Notice`,
beside "Enter manually". Azure running out of quota maps to
`scan_monthly_limit`; every other failure maps to `scan_unavailable`.

The daily message names the limit in force, which only the server knows. So
`ActionError` can carry values for its message, and they travel beside the code in
the result. The text still lives in `content/en/`.

### D8: Access and data

- **Who can scan:** anyone who can already write an expense, meaning the tab's
  owner or an account linked to one of its participants (`canEditEvent`). No
  access tier widens.
- **What is stored:** who scanned and when, for the limits. `/privacy` says so.
- **Schema:** one additive migration. No existing rows change.

## Risks / Trade-offs

- [Azure's line-item accuracy on receipts is unproven; no independent figures
  were found] → Task 1.2 tries real receipts before any code is written. If it
  fails, revise D6 to another provider; D2 to D5 mostly carry over.
- [The landing page loses a selling point, "photos never leave your device"] →
  Accepted. The row is removed rather than reworded into a weaker claim.
- [Existing users relied on that promise] → The scan card discloses the change
  before every photo, not only on `/privacy`.
- [With the per-person cap off, one person can use the whole month's scans] →
  The monthly cap still applies, and manual entry always works.
- [Previews and local development share the 500 pages if they share a resource]
  → Their scan counts are in separate databases, so leave the variables unset
  there or use a second resource.
- [Azure's quota month may not match the UTC month] → Azure's own quota error
  maps to the same message.
- [A wrong reading can still add up] → Every draft is reviewed before saving.
- [Very long receipts lose detail when shrunk] → The person can fix the draft or
  enter it by hand. Multi-photo scanning is a non-goal.

## Migration Plan

1. Create the Azure resource (done) and try real receipts (human).
2. Set the two variables in Vercel's Production environment (done; they apply
   from the next production deployment).
3. Release. The migration only adds a table.

To roll back, unset the variables and redeploy: scanning disappears and manual
entry stays. The table can remain.

## Resolved Questions

- **Azure region:** Canada Central, on the free (F0) tier. `/privacy` doesn't name
  it, because the resource could move.
