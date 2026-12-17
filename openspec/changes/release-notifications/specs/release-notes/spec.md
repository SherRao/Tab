# Spec Delta

## Purpose

Tells people using Tab, in plain words, what changed for them in a release:
once per release, only for releases that changed something they'd notice, and
only after production runs it.

## ADDED Requirements

### Requirement: Release notes are written by a person, in content

Each release's notes SHALL live in `src/content/en/releases.ts`, keyed by version, as a headline and one to five sentences written by a person. A version with no entry, or with a null entry, SHALL NOT be announced. Notes SHALL NOT be generated from commit messages, the changelog, or the GitHub release.

#### Scenario: Feature release with notes

- **GIVEN** `releaseNotes["0.16.0"]` has the headline "Tab can now tell you what's happening" and two sentences
- **WHEN** 0.16.0 is announced
- **THEN** every notification, email, and `/whats-new` entry for it uses exactly that headline and those sentences

#### Scenario: Chore-only release

- **GIVEN** 0.16.1 contains only a dependency bump and has no entry
- **WHEN** 0.16.1 is deployed and the announcement is triggered
- **THEN** nothing is recorded, nobody is notified, and the trigger is told there is nothing to announce

### Requirement: Release notes are plain language

A content test SHALL fail when a release note contains a PR or issue number, a commit type or scope prefix, a URL, code, Markdown, or a version number, when a headline is longer than 60 characters, or when a sentence is longer than 160.

#### Scenario: Developer wording is rejected

- **WHEN** an entry's sentence contains "(#354)" or starts with "fix(expenses):"
- **THEN** the content test fails

### Requirement: A release PR without notes gets one reminder

When release-please opens or updates its release PR and that version's changelog section has Features or Bug Fixes, and `releaseNotes` on `main` has no key for that version, the release workflow SHALL leave a single comment on the PR saying the release won't be announced without notes. Later runs SHALL update that comment rather than add another. The reminder SHALL NOT block the release.

#### Scenario: Missing notes

- **GIVEN** the release PR for 0.16.0 lists a feature and `releaseNotes` has no "0.16.0" key
- **WHEN** release-please updates the PR
- **THEN** the PR has one reminder comment

#### Scenario: Explicitly nothing to say

- **GIVEN** `releaseNotes["0.16.1"]` is null
- **WHEN** release-please updates the 0.16.1 release PR
- **THEN** no reminder is posted

### Requirement: A release is announced only after production runs it

After the release workflow merges a release into `live`, it SHALL call the production announcement endpoint with the released version and keep calling until the endpoint reports the release done or has nothing to announce, waiting while the endpoint reports that production runs a different version, for up to 20 minutes. The announcement SHALL also be startable by hand for a version. The endpoint SHALL announce only the version the serving deployment was built from.

#### Scenario: Deploy still building

- **GIVEN** production still runs 0.15.0
- **WHEN** the workflow asks to announce 0.16.0
- **THEN** the endpoint reports production runs 0.15.0, nothing is recorded, and the workflow retries

#### Scenario: Build fails

- **GIVEN** the `live` build of 0.16.0 fails
- **WHEN** the workflow has retried for 20 minutes
- **THEN** the workflow fails and nobody is notified about 0.16.0

### Requirement: Each release is announced once

Announcing a version SHALL record it once and create at most one release notification per account and at most one release email per account, however many times or how concurrently the endpoint is called. Recording the release and creating its in-app notifications SHALL happen together or not at all. An announcement interrupted while emailing SHALL resume where it stopped on the next call.

#### Scenario: Trigger fires twice

- **GIVEN** 0.16.0 was announced and its emails sent
- **WHEN** the workflow is re-run for 0.16.0
- **THEN** no notification or email is added, and the endpoint reports done

#### Scenario: Interrupted email batches

- **GIVEN** 250 accounts opted in to release emails and the first call emailed 100 before failing
- **WHEN** the endpoint is called again
- **THEN** the remaining 150 are emailed and none of the first 100 is emailed again

#### Scenario: Concurrent calls

- **WHEN** two calls to announce 0.16.0 arrive at once
- **THEN** one sends the next batch and the other reports it's busy, and no one is emailed twice

### Requirement: Release audience and channels

A release announcement SHALL reach every account that exists when it is recorded: an in-app notification when the account's "Tab updates" in-app setting is on (on by default), and an email when its "Tab updates" email setting is on (off by default). Accounts created afterwards SHALL NOT get that release's notification or email. A release notification SHALL have no actor and no tab.

#### Scenario: Defaults

- **GIVEN** Sam has never saved notification settings
- **WHEN** 0.16.0 is announced
- **THEN** Sam gets an in-app notification and no email

#### Scenario: Opted in to email

- **GIVEN** Maya turned on "By email" for Tab updates
- **WHEN** 0.16.0 is announced
- **THEN** Maya gets the in-app notification and one email

#### Scenario: In-app off

- **GIVEN** Jo turned off "In the app" for Tab updates
- **WHEN** 0.16.0 is announced
- **THEN** Jo gets no release notification

#### Scenario: Signed up later

- **WHEN** Priya creates an account after 0.16.0 was announced
- **THEN** Priya has no notification for 0.16.0 and can read it on `/whats-new`

### Requirement: The announcement endpoint is a machine call

`POST /api/releases/announce` SHALL act only when the server has the announcement secret configured, the request carries it as a bearer token (compared in constant time), and the server is not a preview deployment. It SHALL accept only a version, SHALL NOT accept copy, user ids, or recipients, and SHALL NOT use or require a session. Its responses SHALL carry only a status, the deployed version, and counts, never addresses or names. The secret SHALL NOT be logged or sent to the browser.

#### Scenario: No secret configured

- **GIVEN** the server has no announcement secret
- **WHEN** anything posts to the endpoint
- **THEN** it responds not found and nothing changes

#### Scenario: Wrong token

- **WHEN** a request carries a different bearer token
- **THEN** it responds unauthorized and nothing changes

#### Scenario: Preview deployment

- **GIVEN** a preview deployment that somehow has the secret
- **WHEN** the endpoint is called with it
- **THEN** it refuses and nobody is notified

#### Scenario: Extra fields

- **WHEN** a valid request also carries a user id or text
- **THEN** they are ignored, and the announcement uses only the deployed notes and every account

### Requirement: Release email

A release email SHALL be sent through the same delivery and from the same address as Tab's other emails, in plain text and HTML. Its subject SHALL include the release's headline, its body SHALL list the release's sentences, and it SHALL link to that release on `/whats-new` and to the notification settings. It SHALL NOT name any person, tab, or amount, or show any version number. All of its copy SHALL be escaped in the HTML.

#### Scenario: Email content

- **GIVEN** Maya opted in and 0.16.0 has a headline and two sentences
- **WHEN** 0.16.0 is announced
- **THEN** Maya's email subject reads "What's new in Tab: " followed by the headline, the body lists both sentences, and it links to `/whats-new` and `/account#notifications`

### Requirement: What's new page

The system SHALL serve `/whats-new` to anyone, signed in or not, listing announced releases newest first, each with the day it was announced, its headline, its sentences, and an anchor a link can scroll to. A release that has not been announced, or whose notes were removed, SHALL NOT be listed.

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor opens `/whats-new`
- **THEN** the page lists announced releases with no redirect to sign-in

#### Scenario: Notes merged but not released

- **GIVEN** `releaseNotes` has an entry for 0.17.0 that hasn't been announced
- **WHEN** anyone opens `/whats-new`
- **THEN** 0.17.0 is not listed
