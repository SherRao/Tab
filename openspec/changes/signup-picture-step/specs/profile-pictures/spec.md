## ADDED Requirements

### Requirement: New accounts choose a picture at signup

The signup form SHALL show the same preset picker as the account page, with the generated picture preselected. Submitting the form with a preset SHALL create the account with that preset as its picture. Submitting with the generated picture, or with no picture, SHALL create the account with its generated picture. A picture value that is not in the preset set SHALL NOT create the account; the form SHALL show an error and keep the signup token so the person can retry. The same form SHALL be shown to people who sign up with Google.

#### Scenario: Pick a preset at signup

- **WHEN** a new account chooses the otter preset and submits the signup form
- **THEN** the otter shows in their header menu and next to their name in every tab where they are linked, and they go to their destination

#### Scenario: Keep the generated picture at signup

- **WHEN** a new account submits the form with the generated picture still selected
- **THEN** the account keeps its generated picture, and they go to their destination

#### Scenario: Unknown preset at signup

- **WHEN** a signup request names a preset that isn't in the set
- **THEN** no account is created, the form shows a picture error, and the person can submit again without requesting a new link

#### Scenario: Google sign-up

- **WHEN** a new account is created through a first Google sign-in
- **THEN** the signup form shows the same picture choice with the generated picture preselected
