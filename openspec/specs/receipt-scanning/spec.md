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

### Requirement: Review before save

The system SHALL pre-fill the expense editor with the parsed draft as an editable suggestion. The system SHALL NOT save the expense without the user reviewing and explicitly saving.

#### Scenario: Draft pre-fills the editor

- **WHEN** parsing completes successfully
- **THEN** the expense editor opens with the description, date, time, line items, tax, tip, and total pre-filled, and the user can modify or delete any value before saving

#### Scenario: Scanned items start shared

- **WHEN** a scanned draft opens in the editor
- **THEN** every item is assigned to everyone on the tab, equally, for the user to narrow down

#### Scenario: Payer defaults to the viewer

- **WHEN** a scanned draft is loaded into the editor and the signed-in viewer is a participant on the tab
- **THEN** the payer field starts as that participant, and the user can change it

#### Scenario: Payer left for the user when the viewer is not a participant

- **WHEN** a scanned draft is loaded into the editor and the viewer is not a participant on the tab
- **THEN** the payer field starts empty and must be chosen by the user

#### Scenario: Long text

- **WHEN** a merchant or item name longer than the editor can save is read
- **THEN** it is shortened to the longest length that can be saved

### Requirement: Graceful failure and fallback

The system SHALL show a clear message and route the user to manual entry when scanning fails, is refused by a limit, or produces no usable draft.

#### Scenario: Unreadable image

- **WHEN** reading yields no line items and no total
- **THEN** the system shows a message that the receipt could not be read and offers manual entry, preserving any partially recognized values in the editor

#### Scenario: Reconciliation still applies

- **WHEN** a scanned draft is saved with mismatched items + tax + tip vs total
- **THEN** the existing non-blocking reconciliation warning is shown, identical to manual entry

#### Scenario: Service unavailable

- **WHEN** the reading service is down, busy, or rejects the request
- **THEN** the scan screen shows a message without technical detail, and the user can try again or enter the expense manually

### Requirement: Scan retries

The system SHALL let the user re-scan or choose a different photo after a failed or unsatisfactory scan without leaving the new-expense page. Re-scanning SHALL start a new draft that replaces the current one, including any edits to it.

#### Scenario: Retake after bad scan

- **WHEN** the user chooses to re-scan after an unsatisfactory result
- **THEN** the scan input resets and a new photo can be taken or selected

### Requirement: Receipt reading in the cloud

The system SHALL read a receipt photo by sending it through Tab's server to one outside reading service. The browser SHALL NOT contact that service directly or hold its credentials.

#### Scenario: Photo is read

- **WHEN** a signed-in user chooses a receipt photo
- **THEN** the photo is sent to Tab's server, which has it read and returns a draft

#### Scenario: Progress feedback

- **WHEN** a photo is being prepared or read
- **THEN** the UI shows that work is in progress until the scan finishes or fails

#### Scenario: Reading takes too long

- **WHEN** the reading service has not finished within 30 seconds
- **THEN** the scan stops with an error message and manual entry is offered

### Requirement: Photo disclosure

The system SHALL state on the scan screen, before a photo is chosen, that the photo is sent to a named outside company to be read. The privacy page SHALL name the company and say what it receives and how long it can keep it.

#### Scenario: Before choosing a photo

- **WHEN** the scan screen opens
- **THEN** it says the photo is sent to Microsoft Azure to be read, before any photo can be sent

#### Scenario: No on-device claims remain

- **WHEN** a visitor reads the landing page, the scan screen, or the privacy page
- **THEN** none of them says that receipt photos stay on the device

### Requirement: Receipt photos are not kept

The system SHALL NOT store receipt photos or write photos or their contents to logs. It SHALL strip photo metadata before upload, and SHALL ask the reading service to delete the photo and result once the scan ends, whether or not it succeeded.

#### Scenario: Successful scan

- **WHEN** a scan returns a draft
- **THEN** the reading service has been asked to delete its copy, and Tab has stored no image

#### Scenario: Scan fails after upload

- **WHEN** the reading service accepted the photo but the scan then fails or times out
- **THEN** the reading service is still asked to delete its copy

#### Scenario: Location metadata

- **WHEN** a photo containing GPS metadata is scanned
- **THEN** the uploaded image contains no GPS metadata

### Requirement: Scan access

The system SHALL accept a scan only from a signed-in user who may add expenses to the tab: its owner, or an account linked to one of its participants. It SHALL reject a file that is not a JPEG image within the size limit, whatever type the client claims.

#### Scenario: Signed out

- **WHEN** a scan is submitted without a session
- **THEN** it is refused and nothing is sent to the reading service

#### Scenario: Not on the tab

- **WHEN** a signed-in user who has the tab's link, but neither owns the tab nor is linked to a participant, submits a scan
- **THEN** it is refused, nothing is sent to the reading service, and no scan is counted

#### Scenario: Unknown tab

- **WHEN** a scan is submitted with a token that matches no tab
- **THEN** it is refused and nothing is sent to the reading service

#### Scenario: Not a valid photo

- **WHEN** the submitted file is too large or is not a JPEG image
- **THEN** it is refused with a message, nothing is sent to the reading service, and no scan is counted

### Requirement: Scan limits

The system SHALL allow each user at most 20 scans in any 24 hours, and all users together at most 500 scans per UTC calendar month. The operator SHALL be able to change either limit and to turn off the per-user one, but not the monthly one. A scan SHALL count once the reading service accepts the photo, whether or not a draft results.

#### Scenario: Daily limit reached

- **WHEN** a user who made 20 scans in the last 24 hours tries another
- **THEN** it is refused with a message that names the daily limit in force, and manual entry is offered

#### Scenario: Monthly limit reached

- **WHEN** 500 scans were made this month and any user tries another
- **THEN** it is refused with a message that scanning is used up for the month, and manual entry is offered

#### Scenario: Per-user limit turned off

- **WHEN** the operator has turned off the per-user limit and a user who made 20 scans in the last 24 hours tries another
- **THEN** it is accepted if the monthly limit has not been reached

#### Scenario: Monthly limit with the per-user limit off

- **WHEN** the per-user limit is off and the monthly limit has been reached
- **THEN** the scan is refused with the monthly message

#### Scenario: Invalid limit setting

- **WHEN** the operator's per-user setting is neither a whole number of 1 or more nor "off"
- **THEN** the limit of 20 applies

#### Scenario: Simultaneous scans at the limit

- **WHEN** two scans are submitted at the same moment and one remains under a limit
- **THEN** exactly one of them is accepted

#### Scenario: Service outage

- **WHEN** the reading service never accepts the photo
- **THEN** the attempt does not count toward either limit

### Requirement: Scanning availability

The system SHALL offer scanning only when the reading service is configured. Otherwise the new-expense flow SHALL open directly on manual entry.

#### Scenario: Not configured

- **WHEN** a user opens the new-expense flow and the reading service is not configured
- **THEN** the expense editor opens with no scan option

### Requirement: Scanned amounts use the tab currency

The system SHALL offer scanning on every tab and SHALL turn scanned amounts into integers in the minor unit of the tab's currency without floating-point arithmetic. It SHALL NOT convert between currencies. An amount with more decimals than the currency has SHALL be left out instead of rounded.

#### Scenario: Two-decimal tab

- **WHEN** a price of 12.34 is scanned on a CAD tab
- **THEN** the item is filled as 12.34 (stored as 1234)

#### Scenario: Zero-decimal tab

- **WHEN** a price of ¥1,200 is scanned on a JPY tab
- **THEN** the item is filled as 1200 (stored as 1200)

#### Scenario: Amount that doesn't fit the currency

- **WHEN** a total is read as 1.2 on a JPY tab
- **THEN** the total is left blank and is not filled as 1

#### Scenario: Unit price and quantity

- **WHEN** a line on a CAD tab has no line total, a unit price of 3.33, and a quantity of 3
- **THEN** the item's amount is exactly 999 cents

#### Scenario: Remainder is not hidden

- **WHEN** a CAD receipt reads as items of 333, 333, and 333 cents, no tax or tip, and a total of 1000 cents
- **THEN** the draft keeps 999 cents of items and a total of 1000 cents, and the existing mismatch warning shows the 1 cent difference

### Requirement: Scanned draft contents

The system SHALL turn what was read into a draft containing the merchant, purchase date and time, line items (name, amount, and quantity), tax amount, tip amount, and total. A field that was not read SHALL be left blank. Subtotals, payments, and change SHALL NOT be added as line items.

#### Scenario: Clean receipt parses fully

- **WHEN** a legible receipt with a merchant name, item lines, tax, tip, and a grand total is scanned
- **THEN** the draft contains the merchant, the item names and amounts, tax, tip, and total from the receipt

#### Scenario: Date and time

- **WHEN** a receipt printed 2026-07-04 19:42 is scanned
- **THEN** the draft's date is July 4, 2026 and its time is 19:42

#### Scenario: Date that could be two days

- **WHEN** a receipt printed 04/07/26 is scanned on July 5, 2026, when both July 4 and April 7 are in the last year
- **THEN** the draft's date and time are left blank

#### Scenario: Two-digit year with one likely day

- **WHEN** a receipt printed 25/11/26 is scanned on December 16, 2026
- **THEN** the draft's date is November 25, 2026, the only reading in the last year

#### Scenario: Future date

- **WHEN** the date is read as a day that has not started anywhere yet
- **THEN** the draft's date and time are left blank

#### Scenario: Quantity on a line

- **WHEN** a line is read with a whole quantity above 1
- **THEN** the item's quantity is filled, and the line is still shared equally until someone assigns units

#### Scenario: Weighed item

- **WHEN** a line is read with a quantity of 0.45
- **THEN** the item keeps its line amount and its quantity is left blank

#### Scenario: Discount line

- **WHEN** a line is read with a negative amount
- **THEN** it is not added as an item

#### Scenario: Several tax lines

- **WHEN** no total tax is read but tax lines of 50 and 99 cents are
- **THEN** the draft's tax is 149 cents

#### Scenario: Japanese receipt

- **WHEN** a legible Japanese receipt with 合計 and 消費税 lines is scanned on a JPY tab
- **THEN** those amounts are used as the total and the tax, not as line items

#### Scenario: Tax already in the prices

- **WHEN** the items plus tip already equal the total exactly, such as items of 1200 yen, tax of 109 yen, and a total of 1200 yen
- **THEN** the draft's tax is left blank
