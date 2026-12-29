# Spec Delta

## Purpose

Shows a signed-in person their own money across every tab they are on: what
they owe and are owed, who they settle up with, and what they spend over time.

## ADDED Requirements

### Requirement: Dashboard is the signed-in viewer's own page

The system SHALL serve a personal dashboard at `/dashboard` to signed-in users only. It SHALL cover the tabs where the viewer's account is linked to a participant, and no others. A signed-out visitor SHALL be sent to sign in and returned to the page afterward, with any filter in the address kept.

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor opens `/dashboard`
- **THEN** they are sent to sign in, and after signing in they return to `/dashboard`

#### Scenario: Signed-out visitor with a filter

- **WHEN** a signed-out visitor opens the dashboard's address with the last 5 tabs selected and signs in
- **THEN** they return to the dashboard with the last 5 tabs selected

#### Scenario: Tab the viewer owns but isn't on

- **WHEN** the viewer owns a tab but isn't one of its participants
- **THEN** nothing from that tab appears on their dashboard

#### Scenario: Unanswered invitation or claim

- **WHEN** the viewer has an invitation they haven't accepted, or a claim waiting for approval, on a tab
- **THEN** nothing from that tab appears on their dashboard

#### Scenario: No tabs

- **WHEN** a viewer who is on no tab opens `/dashboard`
- **THEN** the page says there is nothing to show yet and offers to start a tab

### Requirement: Dashboard is linked from the tabs list

The `/tabs` page SHALL link to `/dashboard`.

#### Scenario: Opening from the list

- **WHEN** a signed-in user follows the dashboard link on `/tabs`
- **THEN** `/dashboard` opens showing all their tabs

### Requirement: Amounts are grouped by currency

Every total, list, and chart on the dashboard SHALL be grouped by the tabs' currencies. The system SHALL NOT convert between currencies or add amounts in different ones. The viewer's default currency SHALL come first when they have amounts in it, then the others by currency code.

#### Scenario: Two currencies

- **WHEN** the viewer is owed 1000 cents on a CAD tab and 500 cents on a USD tab
- **THEN** the net position shows CA$10.00 and $5.00 as separate totals, and no combined figure

#### Scenario: Order of currencies

- **WHEN** the viewer's default currency is USD and they have amounts in CAD, EUR, and USD
- **THEN** USD comes first, then CAD, then EUR

#### Scenario: No amounts in the default currency

- **WHEN** the viewer's default currency is USD and they have amounts only in EUR and CAD
- **THEN** CAD comes first, then EUR, and USD isn't shown

#### Scenario: Currency without decimals

- **WHEN** the viewer's share on a JPY tab is 1000 yen
- **THEN** it shows as ¥1,000, never ¥10.00

### Requirement: Net position across all tabs

For each currency, the dashboard SHALL show the total the viewer is owed (the sum of their positive net balances) and the total they owe (the sum of their negative ones). Each tab's balance SHALL equal, to the cent, the one on its event page. Debts on one tab SHALL NOT cancel credits on another. Settled tabs SHALL count, and drafts SHALL NOT.

#### Scenario: Owed on one tab and owing on another

- **WHEN** the viewer's net balance is +666 cents on one tab and -334 cents on another in the same currency, where each is a 1000-cent receipt split evenly three ways and the viewer takes the remainder cent (334 / 333 / 333)
- **THEN** the net position shows $6.66 owed to them and $3.34 they owe

#### Scenario: Settled tab with an unpaid balance

- **WHEN** a tab was marked settled while the viewer still owed 500 cents on it
- **THEN** those 500 cents count toward what they owe

#### Scenario: Draft tab

- **WHEN** the viewer owes 500 cents on a tab marked as a draft
- **THEN** those 500 cents don't count toward the net position

### Requirement: Net position shows only currencies with a balance

A currency SHALL appear in the net position when the viewer's balance is not zero on at least one of its tabs that isn't a draft. It SHALL then show both totals, a zero one included. When no currency appears, the net position SHALL say the viewer is settled up.

#### Scenario: Only owing

- **WHEN** the viewer owes 334 cents on their only CAD tab
- **THEN** CAD shows CA$0.00 owed to them and CA$3.34 they owe

#### Scenario: One currency settled

- **WHEN** the viewer owes 500 cents on a CAD tab and their balance is zero on every USD tab
- **THEN** the net position shows CAD and leaves USD out

#### Scenario: Nothing outstanding

- **WHEN** the viewer's balance is zero on every tab that isn't a draft
- **THEN** the net position says they're settled up

#### Scenario: Only draft tabs

- **WHEN** every tab the viewer is on is a draft, and they owe 500 cents on one
- **THEN** the net position says they're settled up

### Requirement: Net position ignores filters

The net position SHALL always cover all the viewer's tabs as they stand now, whatever filter is selected, and SHALL say so.

#### Scenario: Filter selected

- **WHEN** the viewer owes 500 cents on their sixth most recent tab and selects the last 5 tabs
- **THEN** the net position still includes those 500 cents

### Requirement: One filter at a time

The dashboard SHALL offer the last 5 tabs, the last 10 tabs, all tabs, or a date range, one at a time, with all tabs as the default. The filter SHALL apply to every section except the net position, and SHALL be part of the page's address so a reload keeps it.

#### Scenario: Default

- **WHEN** the viewer opens `/dashboard` with no filter in the address
- **THEN** every section covers all their tabs and "all tabs" is marked as selected

#### Scenario: Switching from a range to recent tabs

- **WHEN** a date range is active and the viewer selects the last 5 tabs
- **THEN** the range is cleared, its date fields are empty, and the sections cover the last 5 tabs

#### Scenario: Reload

- **WHEN** the viewer reloads the page with the last 10 tabs selected
- **THEN** the last 10 tabs are still selected

#### Scenario: Unknown tab count in the address

- **WHEN** the address asks for a number of tabs other than 5 or 10, with no date range
- **THEN** the page shows all tabs

#### Scenario: Nothing matches

- **WHEN** the selected filter leaves a section with nothing to show
- **THEN** that section says so instead of showing an empty chart or list

### Requirement: The active filter is marked

The dashboard SHALL mark the selected choice among the last 5, last 10, and all tabs, both visibly and to assistive technology. While a date range is in the address, valid or not, none of those choices SHALL be marked. A valid range's days SHALL show in the date fields.

#### Scenario: Recent tabs selected

- **WHEN** the viewer selects the last 5 tabs
- **THEN** that choice looks selected and is announced as the current one, and the other two aren't

#### Scenario: Valid range

- **WHEN** a range from 2026-11-01 to 2026-11-30 is active
- **THEN** both days show in the date fields and no choice is marked

#### Scenario: Invalid range

- **WHEN** the address carries a rejected range
- **THEN** no choice is marked

### Requirement: Recent tabs are ordered by the tab's date

"Last 5" and "last 10" SHALL take the viewer's most recent tabs by the tab's start date, or by the day it was created (UTC) when it has none. Drafts and settled tabs SHALL count. Tabs on the same day SHALL be ordered by the most recently created first. The count SHALL be across all currencies together.

#### Scenario: Old trip entered late

- **WHEN** the viewer has six tabs, and the one created last is dated a year before the others
- **THEN** the last 5 tabs leave that one out

#### Scenario: Fewer tabs than asked for

- **WHEN** the viewer is on 3 tabs and selects the last 5
- **THEN** all 3 are covered

### Requirement: Date range filter

A date range SHALL include both its end days, and either end SHALL be allowed to be open. It SHALL select receipts by their purchase date, or by the day they were entered (UTC) when they have none, and payments by the day they were recorded (UTC).

#### Scenario: Receipt inside, payment outside

- **WHEN** the range is 2026-11-01 to 2026-11-30, and a tab has a receipt purchased on 2026-11-30 and a payment recorded on 2026-12-01
- **THEN** the receipt counts toward spending and the payment isn't listed

#### Scenario: Open start

- **WHEN** only the end day 2026-11-30 is given
- **THEN** everything up to and including that day counts

#### Scenario: Both ends blank

- **WHEN** the viewer applies a range with both days empty
- **THEN** the page shows all tabs

### Requirement: Invalid date range is reported

When a range's day isn't a real calendar day, or its end is before its start, the dashboard SHALL show an error that says what to fix. It SHALL keep showing the net position and SHALL NOT show filtered figures for the rejected range.

#### Scenario: Reversed range

- **WHEN** the viewer applies a range from 2026-12-10 to 2026-12-01
- **THEN** an error says the end must not be before the start, both dates stay filled in, the net position still shows, and no other section shows amounts

#### Scenario: Impossible day

- **WHEN** the address carries 2026-02-30 as the start
- **THEN** an error says the date isn't valid, and that date field is empty

#### Scenario: Single day

- **WHEN** the range starts and ends on 2026-12-10
- **THEN** it is accepted and covers that day

### Requirement: Spending is the viewer's own share

Spending figures SHALL be the viewer's own share of receipts, never the receipts' full totals. They SHALL include draft and settled tabs. Each receipt's share SHALL be the one the tab's own rounding gives it, whatever filter is selected, so shares over a whole tab add up to the viewer's share on its event page.

#### Scenario: Remainder cent with a filter

- **WHEN** a tab has two 1000-cent receipts split evenly among the viewer, who was added to the tab first, and two others, the November receipt was entered first and the December one second, so the viewer's shares are 334 and 333 cents, and the range covers only December
- **THEN** spending shows 333 cents, not the 334 that splitting the December receipt on its own would give

#### Scenario: Whole tab

- **WHEN** the same tab is viewed with all tabs selected
- **THEN** the viewer's spending on it is 667 cents (334 + 333), the same as on its event page

#### Scenario: Draft tab

- **WHEN** the viewer's share on a draft tab is 500 cents
- **THEN** those 500 cents count toward spending

### Requirement: Spending by month

For each currency, the dashboard SHALL show a bar chart of the viewer's spending per calendar month, newest first, with each month's name, year, and amount as text. A receipt SHALL belong to the month of its purchase date, or of the day it was entered (UTC) when it has none. Months without spending SHALL be left out.

#### Scenario: Receipt entered in a later month

- **WHEN** a receipt purchased on 2026-11-30 is entered on 2026-12-02
- **THEN** the viewer's share counts toward November 2026

#### Scenario: Undated receipt

- **WHEN** a receipt with no purchase date is entered at 2026-12-01 00:30 UTC
- **THEN** the viewer's share counts toward December 2026

#### Scenario: Same month in two years

- **WHEN** the viewer spent in December 2025 and December 2026
- **THEN** the chart shows two separate months, each labelled with its year

#### Scenario: Phone width

- **WHEN** the page is viewed 390px wide
- **THEN** every month's label, bar, and amount fit without sideways scrolling

### Requirement: Monthly spending can be split by tab

The viewer SHALL be able to turn splitting the monthly chart by tab on and off, and the choice SHALL survive a change of filter. It is off by default. When on, the five tabs they spent most on in that currency within the filter SHALL each get a color, named in a legend, and the rest SHALL be grouped as "Other". Each part's amount SHALL also be shown as text.

#### Scenario: Seven tabs

- **WHEN** the viewer turns the split on with spending on seven tabs in one currency
- **THEN** the five with the highest spending are named and colored, and the other two are added together as "Other"

#### Scenario: Five tabs or fewer

- **WHEN** the viewer turns the split on with spending on five tabs in one currency
- **THEN** all five are named and there is no "Other"

#### Scenario: Parts add up

- **WHEN** a month has shares of 334 cents on one tab and 333 cents on another
- **THEN** the parts show 334 and 333 cents and the month shows 667

#### Scenario: Order of parts

- **WHEN** a month has spending on several of the legend's tabs
- **THEN** its colored parts and their amounts follow the legend's order, with "Other" last

#### Scenario: Screen reader

- **WHEN** a screen reader user reads a split month
- **THEN** each part's tab name and amount are read, without relying on color

### Requirement: Spending by tab

For each currency, the dashboard SHALL list the viewer's share of each tab within the filter, most recent tab first in the same order as the recent-tabs filter, each linking to its event page. Each row SHALL show the tab's date as `/tabs` does: its event date or range, else the day it was created (UTC). Tabs where that share is zero SHALL be left out.

#### Scenario: Share instead of total

- **WHEN** a tab's only receipt is 1000 cents split evenly three ways and the viewer takes the remainder cent
- **THEN** its row shows $3.34, not $10.00

#### Scenario: Tab without a date

- **WHEN** a tab has no event date and was created on November 30, 2026 (UTC)
- **THEN** its row shows Nov 30

#### Scenario: Range covers part of a tab

- **WHEN** the range covers one of a tab's two receipts
- **THEN** its row shows the viewer's share of that receipt only

### Requirement: Payments by person

For each currency, the dashboard SHALL list each person with what they paid the viewer and what the viewer paid them within the filter. People with no payments either way SHALL be left out. These figures SHALL come from recorded payments, not from receipts, and SHALL include payments on draft and settled tabs. Rows SHALL be ordered by the two amounts added together, highest first, then by name.

#### Scenario: Payments both ways

- **WHEN** Sam paid the viewer 1000 cents on one tab and the viewer paid Sam 250 cents on another in the same currency
- **THEN** Sam's row shows that Sam paid them $10.00 and they paid Sam $2.50

#### Scenario: Order of people

- **WHEN** Sam paid the viewer 1000 cents and was paid 250, and the viewer paid Alex 1100 cents
- **THEN** Sam's row (1250 cents in all) comes before Alex's (1100)

#### Scenario: Payment on a draft tab

- **WHEN** Sam paid the viewer 400 cents on a tab that is now a draft
- **THEN** Sam's row includes those 400 cents

#### Scenario: Shared receipts only

- **WHEN** the viewer shares receipts with Alex but neither has recorded a payment to the other
- **THEN** Alex isn't listed

### Requirement: Only linked accounts are merged across tabs

A person linked to the same account on several tabs SHALL appear once per currency, under their account's current display name. Guests and people who haven't accepted an invitation SHALL be listed separately for each tab, labelled with that tab's name, even when names match.

#### Scenario: Linked on two tabs

- **WHEN** Sam's account is linked on two CAD tabs and paid the viewer 1000 cents on one and 500 on the other
- **THEN** one row for Sam shows $15.00 paid to the viewer

#### Scenario: Guests with the same name

- **WHEN** two tabs each have a guest called "Sam" who paid the viewer
- **THEN** there are two rows, each labelled with its tab

#### Scenario: Invited but not accepted

- **WHEN** Sam is linked on one tab and has an unanswered invitation on another, with payments on both
- **THEN** the second tab's payments are in their own row labelled with that tab, and nothing shows that both are the same account

### Requirement: Linked people with the same name are told apart

When two or more linked accounts on the dashboard have the same display name, each SHALL be shown with their @username. Guests with the same name on one tab, and tabs with the same name, SHALL be shown as they are.

#### Scenario: Two accounts called Sam

- **WHEN** two different linked accounts, both with the display name "Sam", have paid the viewer
- **THEN** there are two rows, each showing its own @username

#### Scenario: One account with that name

- **WHEN** only one linked account on the dashboard is called "Sam"
- **THEN** its row shows no @username

### Requirement: Payment history

The dashboard SHALL list the payments within the filter that the viewer sent or received, newest recorded first across all their tabs in a currency, each with who paid whom, the amount, the tab, and the day it was recorded (UTC). Payments on draft and settled tabs SHALL be included. Payments between other people SHALL NOT be shown.

#### Scenario: Someone else's payment

- **WHEN** a tab has a payment from Alex to the viewer and one from Alex to Sam
- **THEN** only the payment from Alex to the viewer is listed

#### Scenario: Payments on several tabs

- **WHEN** the viewer has payments recorded on December 1 and 3 on one tab and on December 2 on another, in the same currency
- **THEN** they are listed as December 3, 2, 1, not tab by tab

#### Scenario: Payment on a draft tab

- **WHEN** Sam paid the viewer 400 cents on a tab that is now a draft
- **THEN** the payment is listed

#### Scenario: Payment on a settled tab

- **WHEN** the viewer paid Sam 250 cents before the tab was marked settled
- **THEN** the payment is listed

### Requirement: Dashboard grants no new access

The dashboard SHALL show only what the viewer can already see on tabs they are on, and only from their own side. It SHALL NOT show other people's balances or spending, account emails, payment handles, or another person's tabs.

#### Scenario: Another account's id in the address

- **WHEN** a signed-in user adds another account's or person's id to the dashboard's address
- **THEN** the page still shows only their own figures

#### Scenario: Deleted tab

- **WHEN** a tab the viewer was on is deleted
- **THEN** its figures are gone the next time they open the dashboard
