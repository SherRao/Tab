## ADDED Requirements

### Requirement: New accounts are offered a picture at signup

After a new account is created, the person SHALL see an optional picture step before their destination. The step SHALL show the same preset picker as the account page, with the generated picture preselected. Saving a preset SHALL make it the account's picture. Keeping the generated picture or skipping SHALL leave the account's picture as the generated one. The skip control SHALL be a secondary action, always available, and the step SHALL NOT be shown again to a person who skipped; the account page remains the place to change the picture later. The step SHALL be shown the same way to people who sign up with Google. The step SHALL write only the signed-in user's own picture and SHALL accept only presets in the set.

#### Scenario: Pick a preset at signup

- **WHEN** a new account chooses the otter preset and saves on the picture step
- **THEN** the otter shows in their header menu and next to their name in every tab where they are linked, and they go to their destination

#### Scenario: Skip at signup

- **WHEN** a new account skips the picture step
- **THEN** the account keeps its generated picture, and they go to their destination

#### Scenario: Keep the generated picture at signup

- **WHEN** a new account saves the step with the generated picture still selected
- **THEN** the account keeps its generated picture, and they go to their destination

#### Scenario: Unknown preset at signup

- **WHEN** a request on the picture step names a preset that isn't in the set
- **THEN** the account's picture is unchanged and the step shows an error with the skip control still available

#### Scenario: Google sign-up

- **WHEN** a new account is created through a first Google sign-in
- **THEN** it shows the same picture step with the generated picture preselected
