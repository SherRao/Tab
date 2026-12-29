# Spec Delta

## ADDED Requirements

### Requirement: Privacy page covers uploaded pictures

The privacy page SHALL say that Tab keeps a picture a person uploads, cropped and shrunk with its hidden details such as location removed; that Vercel Blob stores it; that Tab serves it itself, so viewers' browsers don't contact the storage; that anyone who can open a tab with that person, or has the picture's address, can see it; and that replacing or removing it, or deleting the account, deletes it. Its "last updated" date SHALL change with it.

#### Scenario: Upload disclosure

- **WHEN** a visitor reads `/privacy`
- **THEN** the page lists uploaded pictures among what Tab keeps, names Vercel Blob as holding them, and says who can see them and how they are removed
