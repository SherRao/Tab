/**
 * How account search reads what was typed, and how it matches and ranks the
 * accounts that share a tab with the searcher. Pure; `searchAccounts` in
 * `participants.ts` does the reads.
 */

import { isValidEmail } from "./account-rules";

const MIN_LENGTH = 2;
/** The longest possible email address. */
const MAX_LENGTH = 254;

export type PeopleQuery =
  | { kind: "email"; text: string }
  | { kind: "name"; text: string; usernameOnly: boolean };

/** What the typed text searches for, or null when it can't match anything. */
export function parsePeopleQuery(raw: string): PeopleQuery | null {
  const typed = normalize(raw);
  const usernameOnly = typed.startsWith("@");
  const text = usernameOnly ? typed.slice(1).trim() : typed;
  const { length } = [...text];
  if (length < MIN_LENGTH || length > MAX_LENGTH) return null;
  if (text.includes("@")) return isValidEmail(text) ? { kind: "email", text } : null;
  return { kind: "name", text, usernameOnly };
}

/** Composed (NFC), so an accented letter counts as one character however it was typed. */
function normalize(text: string): string {
  return text.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Drop accents: "josé" becomes "jose". */
function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC");
}

/** How well an account matches; lower is better. */
export const MATCH_TIER = { exact: 1, prefix: 2, substring: 3, fuzzy: 4 } as const;
type MatchTier = (typeof MATCH_TIER)[keyof typeof MATCH_TIER];

interface Named {
  username: string;
  displayName: string;
}

/** The best tier over the username and display name, or null for no match. */
export function matchTier(
  account: Named,
  query: Extract<PeopleQuery, { kind: "name" }>,
): MatchTier | null {
  const text = fold(query.text);
  if (!text) return null;
  const fields = query.usernameOnly ? [account.username] : [account.username, account.displayName];
  const tiers = fields
    .map((field) => fieldTier(fold(normalize(field)), text))
    .filter((tier) => tier !== null);
  return tiers.length > 0 ? (Math.min(...tiers) as MatchTier) : null;
}

const SEPARATORS = /[ \-_.]+/;

function wordsOf(text: string): string[] {
  return text.split(SEPARATORS).filter(Boolean);
}

function fieldTier(field: string, text: string): MatchTier | null {
  if (field === text) return MATCH_TIER.exact;
  let at = field.indexOf(text);
  if (at !== -1) {
    for (; at !== -1; at = field.indexOf(text, at + 1)) {
      if (at === 0 || SEPARATORS.test(field[at - 1])) return MATCH_TIER.prefix;
    }
    return MATCH_TIER.substring;
  }
  const queryWords = wordsOf(text);
  if (queryWords.length === 0) return null;
  const fieldWords = wordsOf(field);
  const everyWordIsClose = queryWords.every((queryWord) =>
    fieldWords.some((word) => distanceToStart(queryWord, word) <= errorBudget(queryWord)),
  );
  return everyWordIsClose ? MATCH_TIER.fuzzy : null;
}

function errorBudget(word: string): number {
  const { length } = [...word];
  if (length <= 3) return 0;
  return length <= 7 ? 1 : 2;
}

/**
 * The fewest edits that turn `typed` into some prefix of `word`. An edit is an
 * insertion, deletion, substitution, or swap of two adjacent letters (optimal
 * string alignment).
 */
function distanceToStart(typed: string, word: string): number {
  const a = [...typed];
  const b = [...word];
  let beforeLast: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], beforeLast[j - 2] + 1);
      }
    }
    beforeLast = last;
    last = row;
  }
  return Math.min(...last);
}

/** How much an account has split with the searcher. */
interface Familiarity {
  username: string;
  sharedTabs: number;
  newestSharedTab: Date;
}

/** Most shared tabs first, then the newest shared tab, then username. */
export function compareFamiliarity(a: Familiarity, b: Familiarity): number {
  return (
    b.sharedTabs - a.sharedTabs ||
    b.newestSharedTab.getTime() - a.newestSharedTab.getTime() ||
    (a.username < b.username ? -1 : a.username > b.username ? 1 : 0)
  );
}

/**
 * Search results in order: an exact username or email, then accounts that
 * share a tab by how well they match, then everyone else. `strict` is what the
 * database matched, already ordered by username; it may repeat `shared` ones.
 */
export function rankMatches<Account extends Named & { id: number }>(
  query: PeopleQuery,
  shared: (Account & Familiarity)[],
  strict: Account[],
): Account[] {
  // An email query's only possible strict match is the account with that email.
  const exact = strict.filter((a) => query.kind === "email" || a.username === query.text);
  const familiar =
    query.kind === "email"
      ? []
      : shared
          .flatMap((account) => {
            const tier = matchTier(account, query);
            return tier === null ? [] : [{ account, tier }];
          })
          .toSorted((a, b) => a.tier - b.tier || compareFamiliarity(a.account, b.account))
          .map(({ account }) => account);
  const seen = new Set<number>();
  return [...exact, ...familiar, ...strict].filter(({ id }) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
