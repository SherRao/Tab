# Proposal

## Why

Receipt scanning reads text with Tesseract in the browser and sorts it with
keyword rules, so it loses the receipt's layout, misses the merchant, and
often turns stray lines into items (issue #215). Azure's prebuilt receipt model
returns those fields directly, reads Japanese, and is free for 500 pages a
month, which is enough for Tab today.

## What Changes

- **BREAKING (privacy promise):** scanning sends the photo to Tab's server and
  on to Microsoft Azure. On-device scanning is removed. The scan card says so
  before a photo is chosen. Manual entry stays as the way to send no photo.
- A scan fills in the merchant as the expense description, plus line items with
  quantities, tax, tip, and total. The person still reviews before saving.
- Tab never stores the photo. It asks Azure to delete its copy as soon as the
  result is read.
- Scanning is capped at 20 scans per person in any 24 hours and 500 scans a
  month across Tab. Past a cap, people get a clear message and manual entry. The
  operator can change the per-person cap or turn it off; the monthly one always
  applies.
- Scanning is hidden when Azure isn't configured, as Google sign-in is.
- Copy that promises on-device scanning changes: the scan card, `/privacy`, the
  landing page (a feature card and a comparison row), and the README.
- Tesseract, the text parser, and its fixtures are removed. The in-flight
  `self-host-ocr-assets` change is dropped, because nothing is left to host.

## Non-goals

- Filling in the receipt's date and time. An expense can now hold both, but the
  `expenses` spec says they start blank on a scanned draft. Azure does return
  them, so this is a small follow-up that changes that spec.
- Discount lines. Azure returns no discount field and Tab rejects negative
  amounts; the existing mismatch warning covers these receipts.
- Currency conversion, or warning that a receipt is in another currency.
- Chinese receipts. Azure's receipt model doesn't list Chinese as supported.
- Keeping receipt photos, scanning several photos into one expense, or PDFs.
- Highlighting individual fields Azure is less sure of.
- A second provider or fallback model.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `receipt-scanning`: on-device OCR is replaced by reading in the cloud, with
  requirements for disclosure, photo handling, access, limits, and
  availability. Drafts gain the merchant and quantities.

`privacy-policy` needs no requirement change. It already requires the page to
name the outside companies and match the product; only the copy changes.

## Impact

- **New:** `src/lib/azure-receipt.ts` (the only file that talks to Azure),
  `src/lib/receipt-draft.ts` (Azure's fields to a draft), `src/lib/scan-limits.ts`,
  and a `scanReceiptAction` server action.
- **Changed:** `scan-receipt.tsx`, `new-expense-flow.tsx`, the new-expense page,
  `image-preprocess.ts`, `action-errors.ts`, `next.config.ts`, and copy in
  `content/en/` (`expense`, `privacy`, `landing`).
- **Removed:** `src/lib/receipt-parse.ts`, its tests and fixtures, and the
  `tesseract.js` dependency. No dependency is added.
- **Database:** a new `receipt_scans` table, which is additive.
- **Operations:** an Azure Document Intelligence resource on the free (F0) tier
  and two environment variables in Vercel, plus two optional ones for the limits.
- **Docs:** `AGENTS.md`, `README.md`, `.env.example`.
