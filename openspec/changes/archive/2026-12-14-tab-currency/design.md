# Design

## Context

See proposal.md for the motivation. Current state that shapes the approach:

- All money math (`src/lib/ledger.ts`, `src/lib/item-shares.ts`, share
  validation) works on bare integers and never looks at a currency. Only the
  edges assume US dollars: `src/lib/format.ts` (`formatCents` hardcodes
  `"USD"`, `toFixedMoney` / `toCents` hardcode two decimals,
  `CURRENCY_SYMBOL = "$"`), `ui/money-input` (a `$` absolutely positioned in
  `pl-7` padding), and `src/lib/receipt-parse.ts` (×100).
- `toCents` is also used as the percent parser
  (`total-shares-panel.tsx:122`, "12.5" → 1250 basis points).
- `toCents` multiplies a float (`Math.round(n * 100)`), so "12.345" gives
  1234, not 1235, because `12.345 * 100` is `1234.4999…`.
- Money reaches the screen through about 15 components
  (`components/event/*`, `components/expense/*`, `payment/payment-editor`,
  `edit/page.tsx`). Server pages already load the full `events` row
  (`getEventByToken` → `db.select().from(events)`), so a new column arrives
  without query changes.
- The tab-settings form (`event/event-settings-form.tsx`) and account
  preferences (`account/preferences-card.tsx`) already render disabled
  currency selects with copy in `content/en/event.ts` and
  `content/en/account.ts`.

## Goals / Non-Goals

**Goals:**

- One required currency argument on every money helper, so the type checker
  finds every call site that still assumes dollars.
- Decimal-exact parsing for any currency (no float multiply).
- No change to the ledger or to how amounts are stored.

**Non-Goals:**

- A React context or provider for currency. Server components can't read
  it, and most money is rendered on the server.
- Renaming `*Cents` fields and helpers to `*Minor`. A doc comment defines
  "cents" as the minor unit; renaming would touch every money file for no
  behavior change (separate `refactor:` if ever wanted).

## Decisions

### 1. `src/lib/currency.ts`: the list and its rules (pure, client-safe)

- `CURRENCIES`: an ordered `as const` tuple of ISO codes; `CurrencyCode`
  is its element type. Initial list (all 2 decimals except JPY and KRW,
  which have 0): CAD, USD, EUR, GBP, AUD, NZD, JPY, CNY, HKD, SGD, KRW, INR,
  MXN, BRL, CHF, SEK, NOK, DKK, ZAR, AED, THB, PHP.
- `DEFAULT_CURRENCY = "CAD"`, `isCurrencyCode(value): value is CurrencyCode`
  (exact match; no trimming or case folding).
- `currencyDecimals(code)`: from
  `new Intl.NumberFormat("en-US", { style: "currency", currency })
  .resolvedOptions().maximumFractionDigits`, memoized per code.
  *Alternative:* a hand-written decimals table. Rejected: `Intl` is the
  ISO 4217 data already in every runtime, and a test pins the values for
  the curated codes so a runtime change would be caught.
- `canChangeCurrency(from, to, hasMoney)`: true when the decimals match or
  `!hasMoney`. Unit tested; the server action enforces it, and the settings
  form uses it to disable options.
- **Labels are copy**, in `content/en/common.ts` as `currencies: Record<
  CurrencyCode, string>` ("Canadian dollar", "Japanese yen", …), with the
  option template `"{name} ({code})"`. This follows the avatar-preset
  pattern (slugs in `lib/`, labels in content), with a test that the keys
  match `CURRENCIES` exactly. *Alternative:* `Intl.DisplayNames`. Rejected:
  it returns title case ("Canadian Dollar"), which breaks the sentence-case
  rule, and it puts copy outside `src/content/`.

### 2. `src/lib/format.ts`: every helper takes the currency

| Today | After |
|---|---|
| `formatCents(cents)` | `formatCents(cents, currency)`: `Intl` en-US, `currencyDisplay: "symbol"` (CA$, $, ¥, €), formatter cached per code |
| `toFixedMoney(cents)` | `toFixedMoney(cents, currency)`: integer string math, exactly `currencyDecimals` digits ("12.34", "1234") |
| `toCents(v)` | `toCents(v, currency)`: strips everything but digits, `.` and a leading `-` (the old version stripped only `$`, `,` and whitespace), splits on `.`, pads or rounds the fraction to `currencyDecimals` **as a string** (half up), so there's no float multiply. NaN when unparseable |
| `CURRENCY_SYMBOL` | `currencySymbol(currency)`: the `currency` part of `formatToParts` |
| (`toCents` reused) | `toBasisPoints(v)`: percent string → integer basis points, same string rounding with 2 digits |

Exact cents are kept: `toCents("12.345", "CAD") === 1235`, which today
returns 1234. That's a fix and is covered by a test.

The landing demo calls `formatCents(x, "USD")` explicitly.

### 3. Passing the currency: props from the page

Event pages read `event.currency` and pass `currency` down to each
money-rendering component and into the client editors (`ExpenseEditor`,
`NewExpenseFlow`, `PaymentEditor`, `TotalSharesPanel`, `LineItemRow`,
`MoneyInput`). This is plain prop drilling: explicit, works for server
components, and the required argument on the helpers makes a missed
component a type error.

### 4. Schema and migration

`events.currency` and `users.currency`: `text("currency").notNull()
.default("CAD")`. `pnpm db:generate` emits `ALTER TABLE … ADD COLUMN
"currency" text DEFAULT 'CAD' NOT NULL`, which fills existing rows with
CAD in the same statement. That is the "existing data moves to CAD" rule,
with no separate backfill.

No CHECK constraint on the code: the list is expected to grow, and a
constraint would need a migration for each addition. Every write path
validates with `isCurrencyCode`, and reads use the stored value (an
unknown code would still format, since `Intl` knows all ISO codes).

Signup gets CAD from the column default; `createEventRecord` takes the
currency explicitly.

### 5. Changing a tab's currency atomically

`updateEventSettingsAction` validates the code (`?error=currency`). If the
decimals differ from the current currency, it runs one conditional update:

```
UPDATE events SET name…, currency… WHERE id = $1
  AND NOT EXISTS (SELECT 1 FROM expenses WHERE event_id = $1)
  AND NOT EXISTS (SELECT 1 FROM payments WHERE event_id = $1)
```

and redirects with `?error=currency_decimals` when no row was updated. A
read-then-write version would let an expense saved in between land at the
wrong scale; one statement can't. When the decimals match, the update is
unchanged apart from the extra column.

The settings page also passes `hasMoney` (a count from a new
`eventHasMoney(eventId)` in `queries.ts`) so the select disables
options with different decimals, with a hint. This only helps the user;
the server rule decides.

### 6. Account default: its own small form

`updateDefaultCurrency(userId, code)` in `src/lib/account.ts` and
`updateDefaultCurrencyAction` in `account-actions.ts` (session user only,
`?saved=currency` / `?error=currency_invalid`). `PreferencesCard` makes
the currency row a `<form>` with its own `SubmitButton`; the other
preference rows stay disabled. *Alternative:* fold it into the profile
form. Rejected: preferences is a separate card, and coupling it to
username validation would block a currency save on an unrelated error.

`getSessionUser` adds `currency` to its select, so `/account` and
`/create` both have it without another query.

### 6b. One picker: `ui/currency-select`

`/create`, tab settings, and the account page render the same list, so the
`<select>` lives in `src/components/ui/currency-select.tsx` (options from
`CURRENCIES`, labels from `common.currency`, an optional `disabledCodes`
set for options that would change the decimals). Callers pass `id`,
`name`, `defaultValue`, and classes as on a plain select.

The currency symbol is a glyph, not copy: the share editor's amount
option and any "greater than {zero}" message render it through
`currencySymbol` / `formatCents`, never a literal `$` in `src/content/`.

### 7. `/create`

`create/page.tsx` passes the session user's currency to
`CreateTabForm`. The name step gets the select (state kept across Back
like the date); the people step submits it as a hidden `currency`
input. `createEventAction` rejects unknown codes with
`/create?error=currency`.

### 8. `ui/money-input`

Takes `currency`; renders `currencySymbol(currency)` and sets the left
padding from the symbol's length (`CA$` and `SGD` are wider than `$`), so
`dollarAt` becomes `symbolAt`. The placeholder is `toFixedMoney(0,
currency)` ("0.00" or "0"), and `inputMode` is `"numeric"` for
zero-decimal currencies.

### 9. Receipt scanning gate

Superseded: #235 removes this gate. The scanner now reads zero-decimal
currencies, so every tab offers the scan step. The original decision:

`NewExpenseFlow` starts in the `"editor"` stage, rendering no
`ScanReceipt`, when `currencyDecimals(currency) !== 2`. `receipt-parse.ts`
is unchanged (still returns two-decimal cents), which is correct for
every tab that can reach it.

## Access

No access tier changes. Tab currency is saved only through
`updateEventSettingsAction` (owner-only, as today) and at creation (any
signed-in user, as today). The account default is written only for the
`requireSession()` user, with no user id in the form.

## Risks / Trade-offs

- [The display change on existing tabs: `$` becomes `CA$` everywhere] →
  This is the intended outcome (decided: existing data is CAD). Called out
  as BREAKING in the proposal and the PR so it isn't a surprise.
- [`Intl` data differs between runtimes (Node 22 server vs. browser)] →
  Server and client render the same amounts, so a mismatch would show up as
  a hydration warning. Mitigation: a unit test pins decimals and formatted
  output for every curated code, and the list avoids codes whose symbols
  differ across ICU versions.
- [Prop drilling through about 15 components makes a wide diff] →
  Mechanical; the required parameter makes it type-checked. Kept in one
  commit per layer (helpers, event components, editors).
- [A zero-decimal tab loses scanning until #235 (which removes the gate)] →
  Accepted; better than
  storing ×100 amounts.
- [Rounding a typed "1200.6" on a JPY tab to 1201 silently] → Same
  behavior the editor has always had for extra cents; the field then shows
  the rounded value.

## Migration Plan

1. Deploy runs `db:migrate`: the two columns are added with CAD defaults
   (fast; a default constant doesn't rewrite the table on PostgreSQL 11+).
2. The code that reads the columns ships in the same release.
3. Rollback: revert the code. The extra columns are harmless to old code
   (it never selects them by name; `select()` returns extra fields that are
   ignored). Dropping them is optional and loses only currency choices,
   never amounts.
