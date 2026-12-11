# Proposal

## Why

Every tab uses one app-wide currency, US dollars: `formatCents` hardcodes
`USD` and `CURRENCY_SYMBOL` is `"$"`. Groups that travel or live outside the
US can't record what they actually spent, and the "Currency" control in tab
settings and the "Default currency" control on the account page are rendered
disabled. (GitHub issue #202.)

## What Changes

- Each tab has a currency, chosen from a curated list of about 20 common
  currencies. Every amount on the tab is shown in it, with the currency's
  full symbol (`CA$1,234.50`, `$1,234.50` for USD, `¥1,235`), and money
  inputs on the tab use its symbol and number of decimals.
- Amounts stay integers, now in the currency's **minor unit** (cents for
  CAD/USD, whole yen for JPY). The number of decimals comes from the
  runtime's `Intl` data. No conversion happens anywhere.
- Each account has a default currency, CAD unless changed. The account
  page's "Default currency" control becomes a working setting.
- `/create` shows a currency picker, pre-filled with the account's default.
- Receipt scanning is offered only on tabs whose currency has two decimals.
- Tab settings' "Currency" control becomes a working, owner-only setting
  saved with name, date, and simplified payments. A tab can switch freely
  between currencies with the same number of decimals; a switch that changes
  the number of decimals (CAD to JPY) is allowed only while the tab has no
  expenses and no payments. Stored amounts are never rewritten.
- Migration: existing tabs and existing accounts get CAD.
  **BREAKING** (display): amounts on existing tabs change from `$` to `CA$`.
- The landing page's ledger demo stays in US dollars.

## Non-goals

- Converting between currencies, or mixing currencies inside one tab.
- Exchange rates of any kind.
- Receipt scanning for currencies without two decimals (follow-up: #235).
  Until then, tabs in those currencies don't offer the scan step at all,
  because the scanner reads two-decimal prices only.
- Locale-specific number formatting (decimal comma, symbol after the
  amount); formatting stays English (`en-US`) with the currency's symbol.
- Offering every ISO 4217 currency; the list is curated.
- Showing a tab's currency on the tabs list.

## Capabilities

### New Capabilities

- `currency`: the curated currency list, how a currency's decimals and
  symbol are determined, the per-account default, and the rule for changing
  a tab's currency.

### Modified Capabilities

- `frontend-component-system`: "Money formatting discipline" formats and
  parses amounts in a given currency instead of always US dollars, and
  percent parsing no longer shares the money parser.
- `event-creation`: `/create` gains a currency picker defaulting to the
  account's default.
- `event-settings`: currency moves from "Planned settings appear disabled"
  into the settings that are shown, validated, saved, and owner-only.
- `account-settings`: default currency moves out of "Planned account
  settings are shown disabled" into a working setting.
- `receipt-scanning`: the scan step is offered only on tabs whose currency
  has two decimals.

## Impact

- **Schema:** `events.currency` and `users.currency`, `text NOT NULL DEFAULT
  'CAD'`, with a generated migration in `drizzle/`.
- **Money helpers:** `src/lib/format.ts` (`formatCents`, `toFixedMoney`,
  `toCents`, `CURRENCY_SYMBOL`) take a currency; a new percent parser
  replaces the `toCents` call in `total-shares-panel.tsx`.
- **Screens:** every event component that shows money, the expense and
  payment editors, `ui/money-input`, `/create`, tab settings, and the
  account preferences card.
- **Actions:** `createEventAction`, `updateEventSettingsAction`, and a new
  account action for the default currency.
- **Ledger:** unchanged. It already works in integers and never sees a
  currency.
- **Access:** no new tiers. Tab currency follows the owner-only settings
  rule, and the account default follows the account rule (own row only).
