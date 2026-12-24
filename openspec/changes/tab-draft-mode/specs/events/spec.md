# Spec Delta

## ADDED Requirements

### Requirement: Tabs list tags drafts
Each row of the `/tabs` list for a draft tab SHALL show a "Draft" tag alongside its total and the viewer's balance. Rows for other tabs SHALL NOT show it.

#### Scenario: Draft in the list
- **WHEN** the viewer owes 1000 cents on a draft tab
- **THEN** its row shows "Draft" and still shows "You owe $10.00"
