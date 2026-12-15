## MODIFIED Requirements

### Requirement: A new account chooses a username

A person signing in for the first time, by link or Google, SHALL reach `/auth/signup` to choose a username and display name before an account is created. The page SHALL show the email the account will use. No account SHALL exist until the form is submitted. Once the form creates the account, the person SHALL go to the optional picture step (`/auth/welcome`) before their destination.

#### Scenario: First sign-in by link

- **WHEN** a person follows a sign-in link for an address with no account
- **THEN** they reach `/auth/signup`, and submitting a valid username and display name creates the account, signs them in, and takes them to the picture step

#### Scenario: Username already taken

- **WHEN** a person submits a username another account has
- **THEN** no account is created, the page says the username is taken or not allowed, and they can try another without requesting a new link

#### Scenario: Abandoned signup

- **WHEN** a person reaches `/auth/signup` and leaves without submitting
- **THEN** no account is created
