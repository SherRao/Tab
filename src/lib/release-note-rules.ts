/**
 * The rules a release note must pass before it can be committed or shipped.
 * The content test and the release workflow's drafting job both run
 * `validateReleaseNote`, so a note that fails here never reaches `main`.
 *
 * The reasons are fixed phrases (plus a field position), never the note's
 * own text, so the drafting job can log them without logging model output.
 */

/** What changed for people in one release: a headline and one to five sentences. */
export interface ReleaseNote {
  headline: string;
  items: string[];
}

export const HEADLINE_MAX = 60;
export const ITEM_MAX = 160;
export const ITEMS_MIN = 1;
export const ITEMS_MAX = 5;

/** A release key: `x.y.z`, optionally with a pre-release suffix. */
export const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

const JARGON = [
  "commit",
  "pull request",
  "PR",
  "API",
  "SDK",
  "schema",
  "migration",
  "endpoint",
  "webhook",
  "refactor",
  "regex",
  "CI",
  "OAuth",
  "cookie",
  "Drizzle",
  "Vercel",
];

const JARGON_PATTERN = new RegExp(
  `\\b(?:${JARGON.map((term) => term.replace(" ", "\\s+")).join("|")})s?\\b`,
  "i",
);

/** A control character other than a line break (reported on its own). */
function hasControlCharacter(s: string): boolean {
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 0;
    if (ch === "\n" || ch === "\r") continue;
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return true;
  }
  return false;
}

/** Each check: the reason phrase and whether a line breaks it. Order is the order reasons appear. */
const LINE_CHECKS: ReadonlyArray<readonly [string, (line: string) => boolean]> = [
  ["has a line break", (s) => /[\r\n\u2028\u2029]/.test(s)],
  ["has a control character", hasControlCharacter],
  ["has a pull request number", (s) => /#\d/.test(s)],
  [
    "starts with a commit prefix",
    (s) =>
      /^\s*(?:feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(?:\([^)]*\))?!?:/i.test(
        s,
      ),
  ],
  ["has a link", (s) => /[a-z][a-z0-9+.-]*:\/\/|\bwww\./i.test(s)],
  ["has a mention", (s) => s.includes("@")],
  ["has code or markup", (s) => /[`*_[\]<>&|\\]/.test(s)],
  ["has a version number", (s) => /\bv?\d+\.\d+\.\d+\b/i.test(s)],
  ["has developer jargon", (s) => JARGON_PATTERN.test(s)],
];

function checkLine(field: string, value: string, max: number): string[] {
  const reasons: string[] = [];
  if (value.trim() === "") reasons.push(`${field} is empty`);
  if (value.length > max) reasons.push(`${field} is longer than ${max} characters`);
  for (const [phrase, breaks] of LINE_CHECKS) {
    if (breaks(value)) reasons.push(`${field} ${phrase}`);
  }
  return reasons;
}

/**
 * Why a release note breaks the rules, one fixed phrase per problem. An empty
 * list means the note is valid. Takes `unknown` so it can check a model's
 * parsed output as well as a typed entry.
 */
export function validateReleaseNote(note: unknown): string[] {
  if (typeof note !== "object" || note === null || Array.isArray(note)) {
    return ["note is not an object"];
  }
  const reasons: string[] = [];
  const { headline, items, ...rest } = note as Record<string, unknown>;
  if (Object.keys(rest).length > 0) reasons.push("note has fields other than headline and items");

  if (typeof headline !== "string") {
    reasons.push("headline is not text");
  } else {
    reasons.push(...checkLine("headline", headline, HEADLINE_MAX));
  }

  if (!Array.isArray(items)) {
    reasons.push("items is not a list");
    return reasons;
  }
  if (items.length < ITEMS_MIN) reasons.push(`has fewer than ${ITEMS_MIN} item`);
  if (items.length > ITEMS_MAX) reasons.push(`has more than ${ITEMS_MAX} items`);
  items.forEach((item, i) => {
    const field = `item ${i + 1}`;
    if (typeof item !== "string") {
      reasons.push(`${field} is not text`);
    } else {
      reasons.push(...checkLine(field, item, ITEM_MAX));
    }
  });
  return reasons;
}

/**
 * The semver keys written in a `releaseNotes` source file, in file order: each
 * line that starts with a quoted `x.y.z` key. A key that isn't semver is not
 * returned, so comparing this with the object's keys catches it.
 */
export function releaseKeys(source: string): string[] {
  const keys: string[] = [];
  for (const line of source.split("\n")) {
    const match = /^\s*"([^"]+)"\s*:/.exec(line);
    if (match && SEMVER.test(match[1])) keys.push(match[1]);
  }
  return keys;
}
