/**
 * Username and display-name rules, shared by signup and the account page so
 * the two can't drift.
 */

/** A stored username: 2 to 24 lowercase letters, digits, or underscores. */
export const USERNAME_PATTERN = /^[a-z0-9_]{2,24}$/;

/** The same rule for an `<input pattern>`, which accepts either case before lowercasing. */
export const USERNAME_INPUT_PATTERN = "[a-zA-Z0-9_]{2,24}";

export const USERNAME_MAX_LENGTH = 24;
export const DISPLAY_NAME_MAX_LENGTH = 60;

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
