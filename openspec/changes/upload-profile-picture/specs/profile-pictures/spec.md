# Spec Delta

## MODIFIED Requirements

### Requirement: User chooses a preset picture

The account page SHALL offer a fixed set of preset pictures, the generated picture, and the account's uploaded picture while it has one. Choosing one SHALL make it the user's picture everywhere. Choosing the generated picture SHALL restore the default. The system SHALL accept only presets in the set, the generated picture, or keeping the account's current upload.

#### Scenario: Pick a preset

- **WHEN** a user chooses the otter preset and saves
- **THEN** the otter shows in their header menu and next to their name in every tab where they are linked

#### Scenario: Back to generated

- **WHEN** a user with the otter preset chooses the generated picture and saves
- **THEN** their picture is their generated identicon again

#### Scenario: Unknown preset

- **WHEN** a request asks to set a preset that isn't in the set
- **THEN** the user's picture is unchanged and an error is shown

#### Scenario: Saving other fields with an upload

- **WHEN** a user with an uploaded picture changes their display name and saves
- **THEN** the uploaded picture stays

#### Scenario: Another account's picture in the request

- **WHEN** a profile save names another account's uploaded picture
- **THEN** the user's picture is unchanged and an error is shown

## ADDED Requirements

### Requirement: User uploads a picture

A signed-in user SHALL be able to upload a picture from the account page's picker. A successful upload SHALL become their picture at once, without saving the profile form. The upload SHALL change only the signed-in user's own picture and SHALL never take a user id from the request. Signup SHALL NOT offer uploading.

#### Scenario: Upload

- **WHEN** a user uploads a JPEG
- **THEN** it shows in their header menu and beside their name in every tab where they are linked

#### Scenario: Unsaved profile edits

- **WHEN** a user types a new display name, without saving, and then uploads a picture
- **THEN** the typed name is still in the form

#### Scenario: Signed-out request

- **WHEN** an upload arrives with no session
- **THEN** nothing is stored and the visitor is sent to sign in

#### Scenario: Signup

- **WHEN** a new account opens the signup form's picture picker
- **THEN** no upload control is shown

### Requirement: Uploads are validated

The server SHALL accept only still or animated JPEG, PNG, or WebP files of at most 4,194,304 bytes and 50 million pixels that decode without error, judged by their content and not their name or declared type. A rejected upload SHALL leave the current picture unchanged and say why.

#### Scenario: HEIC or another format

- **WHEN** a user uploads a HEIC, GIF, or SVG file, including one renamed to `.jpg`
- **THEN** it is refused as an unsupported type

#### Scenario: Too large

- **WHEN** a file of 4,194,305 bytes is sent
- **THEN** it is refused as too large

#### Scenario: Damaged file

- **WHEN** a file starts like a PNG but can't be decoded
- **THEN** it is refused as unreadable

### Requirement: The server processes every upload and strips its metadata

The server SHALL apply the file's EXIF orientation, crop the center square, resize it to 256 by 256 pixels, and re-encode it as a single-frame WebP. The stored picture SHALL carry no metadata from the original: no EXIF, GPS location, XMP, IPTC, or comments. Nothing the browser sends SHALL be stored unprocessed. Automated tests SHALL assert the stripping.

#### Scenario: Photo with a location

- **WHEN** a user uploads a JPEG with EXIF GPS coordinates and camera details
- **THEN** the stored picture contains no EXIF or other metadata

#### Scenario: Sideways phone photo

- **WHEN** an upload's EXIF orientation says to turn it 90 degrees
- **THEN** the stored picture is upright

#### Scenario: Wide photo

- **WHEN** a user uploads an 800 by 400 image
- **THEN** the stored picture is the central square, 256 by 256

#### Scenario: Animated file

- **WHEN** a user uploads an animated WebP
- **THEN** the stored picture is a still of its first frame

### Requirement: Uploaded pictures are served by the app

Uploaded pictures SHALL be stored privately and served from the app's own origin, so a viewer's browser never contacts the storage provider. No response or page SHALL contain the storage address. Anyone with a picture's app address SHALL be able to load it, without signing in. The address SHALL be random, not derived from the account or filename, and SHALL change with each upload, so responses MAY be cached as immutable.

#### Scenario: Anonymous viewer

- **WHEN** a signed-out visitor opens a tab with a participant who uploaded a picture
- **THEN** the picture loads from the app's origin with a long immutable cache lifetime

#### Scenario: Unknown or malformed address

- **WHEN** a picture address names no stored picture or isn't a picture key
- **THEN** the response is not found, is not cached, and reads nothing else from storage

### Requirement: An uploaded picture gives the person their color

The main color of an uploaded picture SHALL decide the person's color on a tab, as for any other picture, and SHALL be read from the processed picture.

#### Scenario: Blue upload

- **WHEN** the only person on a tab uploaded a mostly blue picture
- **THEN** their name shows on blue

### Requirement: Replaced and removed uploads are deleted

The system SHALL delete the stored picture when its account uploads another, chooses a preset or the generated picture and saves, or is deleted. A save or deletion that is refused SHALL keep it.

#### Scenario: Replace

- **WHEN** a user with an upload uploads another
- **THEN** the first is deleted from storage and its address stops serving it

#### Scenario: Switch to a preset

- **WHEN** a user with an upload chooses a preset and saves
- **THEN** the upload is deleted from storage

#### Scenario: Account deletion

- **WHEN** a user with an upload deletes their account
- **THEN** the upload is deleted from storage

#### Scenario: Refused save

- **WHEN** a user with an upload chooses a preset and a taken username, and saves
- **THEN** nothing changes and the upload remains

### Requirement: Uploading is offered only when storage is configured

When picture storage is not configured, the account page SHALL NOT show an upload control, and an upload request SHALL be refused.

#### Scenario: Not configured

- **WHEN** a user opens the picker on a deployment without picture storage
- **THEN** the generated picture and presets are offered and there is no upload control
