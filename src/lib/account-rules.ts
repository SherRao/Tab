/**
 * Username and display-name rules, shared by signup and the account page so
 * the two can't drift.
 */

export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 24;
export const DISPLAY_NAME_MAX_LENGTH = 60;

const USERNAME_LENGTH = `{${USERNAME_MIN_LENGTH},${USERNAME_MAX_LENGTH}}`;

/** A stored username: 2 to 24 lowercase letters, digits, or underscores. */
export const USERNAME_PATTERN = new RegExp(`^[a-z0-9_]${USERNAME_LENGTH}$`);

/** The same rule for an `<input pattern>`, which accepts either case before lowercasing. */
export const USERNAME_INPUT_PATTERN = `[a-zA-Z0-9_]${USERNAME_LENGTH}`;

/** Values for the `{nameMax}`, `{usernameMin}`, and `{usernameMax}` placeholders in account copy. */
export const ACCOUNT_LIMITS = {
  nameMax: DISPLAY_NAME_MAX_LENGTH,
  usernameMin: USERNAME_MIN_LENGTH,
  usernameMax: USERNAME_MAX_LENGTH,
};

/** Trim and lowercase a submitted username. Check it with `USERNAME_PATTERN` afterwards. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username);
}

/** A display name is required after trimming and at most 60 characters. Pass it trimmed. */
export function isValidDisplayName(displayName: string): boolean {
  return displayName.length > 0 && displayName.length <= DISPLAY_NAME_MAX_LENGTH;
}
