# receipt-scanning Specification

## Purpose

Lets users photograph a paper receipt and have the app draft the expense automatically. The photo goes through Tab's server to an outside service that reads it; Tab doesn't keep it, and manual entry sends no photo. Scanned output is always an editable draft that the user reviews before saving.

## Requirements

### Requirement: Receipt capture

The system SHALL let the user provide a receipt photo from the device camera (on mobile) or from the file system, from within the new-expense flow.

#### Scenario: Capture with camera

- **WHEN** a user on a mobile device taps "Scan receipt" and takes a photo
- **THEN** the photo is used as the scan input without leaving the page

#### Scenario: Upload an existing photo

- **WHEN** a user selects an image file from their device
- **THEN** the selected image is used as the scan input

#### Scenario: Manual entry remains available

- **WHEN** a user opens the new-expense flow
- **THEN** they can enter the expense manually without scanning

### Requirement: On-device OCR

The system SHALL perform OCR entirely in the browser. Receipt images SHALL NOT be uploaded to any server or persisted by the app.

#### Scenario: Image stays local

- **WHEN** a receipt is scanned
- **THEN** no image data is sent to the server, and the image is discarded when the user leaves the scan screen

#### Scenario: OCR progress feedback

- **WHEN** OCR is running
- **THEN** the UI shows a progress indication until parsing completes or fails

### Requirement: Parse into expense draft

The system SHALL parse OCR output into a draft containing line items (name and amount), tax amount, tip amount, and total, using amount and keyword heuristics (e.g., lines labeled "tax", "tip", "total"/"balance due").

#### Scenario: Clean receipt parses fully

- **WHEN** a legible receipt with item lines, tax, tip, and a grand total is scanned
- **THEN** the draft contains the item names and amounts, tax, tip, and total from the receipt

#### Scenario: Keyword classification

- **WHEN** a recognized line is labeled "tax", "tip"/"gratuity", or "total"/"balance due"
- **THEN** its amount is classified as tax, tip, or total respectively and not as a line item

#### Scenario: Japanese labels

- **WHEN** a recognized line is labeled 合計 or 消費税
- **THEN** its amount is classified as total or tax respectively and not as a line item
- **AND** lines labeled 小計, お預り, or お釣り are ignored

#### Scenario: Consumption tax already in the prices

- **WHEN** the items, plus any other tax and tip, already add up to the total
- **THEN** a 消費税 line is not added to the draft's tax

### Requirement: Amounts follow the tab currency

The system SHALL offer scanning on every tab and SHALL read amounts as integers in the minor unit of the tab's currency. For a two-decimal currency, a price has two decimals. For a currency with no minor unit, a price is a whole number that ends its line, optionally with a currency symbol or thousands separators; the system SHALL NOT read dates, times, phone numbers, receipt or table numbers, or quantities as prices.

#### Scenario: Two-decimal tab

- **WHEN** a price of 12.34 is scanned on a CAD tab
- **THEN** the item is filled as 12.34 (stored as 1234)

#### Scenario: Zero-decimal tab

- **WHEN** a price of ¥1,200 is scanned on a JPY tab
- **THEN** the item is filled as 1200 (stored as 1200)

#### Scenario: Numbers that are not prices

- **WHEN** a zero-decimal receipt contains a date, a time, a phone number, a table number, or a quantity
- **THEN** none of them becomes an item, tax, tip, or total

#### Scenario: Numbered lines without a money mark

- **WHEN** a zero-decimal receipt has a line that is only a number, transaction, year, room, or points label and its number, only a tax rate and an amount, or a block address ending in a number, with no currency symbol or thousands separator
- **THEN** it does not become an item
- **AND** a longer name such as "Room Service 1200" or "Ramen 1200" still does

### Requirement: Review before save

The system SHALL pre-fill the expense editor with the parsed draft as an editable suggestion. The system SHALL NOT save the expense without the user reviewing and explicitly saving.

#### Scenario: Draft pre-fills the editor

- **WHEN** parsing completes successfully
- **THEN** the expense editor opens with line items, tax, tip, and total pre-filled, and the user can modify or delete any value before saving

#### Scenario: Scanned items start shared

- **WHEN** a scanned draft opens in the editor
- **THEN** every item is assigned to everyone on the tab, equally, for the user to narrow down

#### Scenario: Payer defaults to the viewer

- **WHEN** a scanned draft is loaded into the editor and the signed-in viewer is a participant on the tab
- **THEN** the payer field starts as that participant, and the user can change it

#### Scenario: Payer left for the user when the viewer is not a participant

- **WHEN** a scanned draft is loaded into the editor and the viewer is not a participant on the tab
- **THEN** the payer field starts empty and must be chosen by the user

### Requirement: Graceful failure and fallback

The system SHALL show a clear message and route the user to manual entry when scanning fails or produces no usable draft.

#### Scenario: Unreadable image

- **WHEN** OCR yields no recognizable item lines or total
- **THEN** the system shows a message that the receipt could not be read and offers manual entry, preserving any partially recognized values in the editor

#### Scenario: Reconciliation still applies

- **WHEN** a scanned draft is saved with mismatched items + tax + tip vs total
- **THEN** the existing non-blocking reconciliation warning is shown, identical to manual entry

### Requirement: Scan retries

The system SHALL let the user re-scan or choose a different photo after a failed or unsatisfactory scan without leaving the new-expense page. Re-scanning SHALL start a new draft that replaces the current one, including any edits to it.

#### Scenario: Retake after bad scan

- **WHEN** the user chooses to re-scan after an unsatisfactory result
- **THEN** the scan input resets and a new photo can be taken or selected
