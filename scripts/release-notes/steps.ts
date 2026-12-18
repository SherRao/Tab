/**
 * The release workflow's deterministic drafting steps (design.md, Decision 2,
 * of the release-notifications change). `apply.ts` runs them from the
 * command line; the tests run them with a fake `Io`.
 *
 * Nothing here calls a model. Model output arrives only as the action's
 * structured output, through an environment variable, and is never logged,
 * put in a shell command, a URL, or a git ref. Commands run with argument
 * arrays, never through a shell.
 */
import { randomUUID } from "node:crypto";
import {
  draftInputHash,
  insertReleaseNote,
  parseChangelogSection,
} from "../../src/lib/release-note-draft";
import {
  type ReleaseNote,
  releaseKeys,
  SEMVER,
  validateReleaseNote,
} from "../../src/lib/release-note-rules";

export const RELEASES_FILE = "src/content/en/releases.ts";
export const CONTENT_TEST = "src/content/__tests__/release-notes.test.ts";
export const MARKER = "<!-- release-notes-draft -->";
export const PR_LABEL = "autorelease: pending";
export const HEAD_PREFIX = "release-please--branches--main";
/** `gh pr list` reports the Actions bot as `app/github-actions`; the REST API as `github-actions[bot]`. */
export const BOT_LOGINS = ["app/github-actions", "github-actions[bot]"];
export const BOT_NAME = "github-actions[bot]";
export const BOT_EMAIL = "41898282+github-actions[bot]@users.noreply.github.com";
export const MAX_BULLETS = 40;
export const MAX_CHARS = 4000;

export interface Io {
  /** Runs a command with arguments (no shell) and returns its stdout; throws on a non-zero exit. */
  run(command: string, args: string[]): string;
  readFile(path: string): string;
  writeFile(path: string, text: string): void;
  env: Record<string, string | undefined>;
  /** Sets a step output (`$GITHUB_OUTPUT`). */
  output(name: string, value: string): void;
  log(message: string): void;
}

/** Writes step outputs in the `$GITHUB_OUTPUT` file format, with a random delimiter per value. */
export function formatOutput(name: string, value: string): string {
  const delimiter = `EOF_${randomUUID()}`;
  return `${name}<<${delimiter}\n${value}\n${delimiter}\n`;
}

/**
 * A changelog line with the prompt's data markers taken out, so a commit
 * title can't close the data block and write outside it.
 */
export function stripMarkers(line: string): string {
  return line.replace(/<<<|>>>/g, "").trim();
}

/** The bullets sent to the model: features then fixes, capped by count and total length. */
export function capBullets(features: string[], fixes: string[]): string[] {
  const bullets: string[] = [];
  let chars = 0;
  for (const bullet of [...features, ...fixes]) {
    if (bullets.length >= MAX_BULLETS) break;
    const next = chars + bullet.length + (bullets.length > 0 ? 1 : 0);
    if (next > MAX_CHARS) break;
    bullets.push(bullet);
    chars = next;
  }
  return bullets;
}

/** What a marked comment recorded: the input hash and, when a draft was written, its entry. */
export interface StoredDraft {
  hash: string | null;
  entry: ReleaseNote | null | undefined;
}

const HASH_LINE = /<!-- release-notes-hash: ([0-9a-f]{64}) -->/;
const ENTRY_LINE = /<!-- release-notes-entry: (.*?) -->/;

/**
 * The hash and entry a marked comment holds. An entry that doesn't parse or
 * no longer passes the rules counts as absent, so the job drafts again.
 */
export function readStoredDraft(body: string): StoredDraft {
  const hash = HASH_LINE.exec(body)?.[1] ?? null;
  const raw = ENTRY_LINE.exec(body)?.[1];
  if (raw === undefined) return { hash, entry: undefined };
  try {
    const entry: unknown = JSON.parse(raw);
    if (entry === null) return { hash, entry: null };
    return validateReleaseNote(entry).length === 0
      ? { hash, entry: entry as ReleaseNote }
      : { hash, entry: undefined };
  } catch {
    return { hash, entry: undefined };
  }
}

const REVIEW_NOTE =
  "Review the entry in Files changed. Merging this PR publishes it. Edits made on this branch " +
  "are replaced the next time `main` changes; to make wording final, merge a `docs(content)` " +
  "change to `main` first.";

/** The marked comment for a written draft (a validated note, or null for "nothing to say"). */
export function draftCommentBody(version: string, hash: string, note: ReleaseNote | null): string {
  const lines = [
    MARKER,
    `<!-- release-notes-hash: ${hash} -->`,
    `<!-- release-notes-entry: ${JSON.stringify(note)} -->`,
    `**Release note draft for ${version}**`,
    "",
  ];
  if (note === null) {
    lines.push(
      `The draft says nothing in ${version} is something people would notice, so it won't be announced.`,
    );
  } else {
    // Validated text has no markup characters, so it renders as plain text.
    lines.push(`> ${note.headline}`, "", ...note.items.map((item) => `- ${item}`));
  }
  lines.push("", REVIEW_NOTE);
  return lines.join("\n");
}

/** The marked comment when no note could be drafted. */
export function noNoteCommentBody(version: string): string {
  return [
    MARKER,
    `No release note was drafted for ${version}, so it won't be announced unless an entry is added.`,
  ].join("\n");
}

function repo(io: Io): string {
  const name = io.env.GITHUB_REPOSITORY;
  if (!name || !/^[\w.-]+\/[\w.-]+$/.test(name)) throw new Error("GITHUB_REPOSITORY is not set.");
  return name;
}

function requireEnv(io: Io, name: string, pattern: RegExp): string {
  const value = io.env[name];
  if (!value || !pattern.test(value)) throw new Error(`${name} is missing or malformed.`);
  return value;
}

interface Comment {
  id: number;
  login: string;
  body: string;
}

/** The release PR's marked comment written by the Actions bot, if any. */
export function findMarkedComment(io: Io, pr: string): Comment | null {
  const out = io.run("gh", [
    "api",
    "--paginate",
    `repos/${repo(io)}/issues/${pr}/comments`,
    "--jq",
    "[.[] | {id, login: .user.login, body}] | tostring",
  ]);
  for (const line of out.split("\n")) {
    if (!line.trim()) continue;
    for (const comment of JSON.parse(line) as Comment[]) {
      if (BOT_LOGINS.includes(comment.login) && comment.body.startsWith(MARKER)) return comment;
    }
  }
  return null;
}

function showFile(io: Io, ref: string, path: string): string | null {
  try {
    return io.run("git", ["show", `${ref}:${path}`]);
  } catch {
    return null;
  }
}

/**
 * Step 1–5: find the release PR, read its version and changelog input, and
 * decide whether to draft. Sets `draft=true` only when there is something to
 * draft, plus `pr`, `head`, `version`, `hash`, `bullets`, and, when the marked
 * comment already holds a draft for the same input, `reuse=true` and `note`.
 */
export function input(io: Io): void {
  const skip = (message: string) => {
    io.log(message);
    io.output("draft", "false");
  };
  const prs = JSON.parse(
    io.run("gh", [
      "pr",
      "list",
      "--repo",
      repo(io),
      "--label",
      PR_LABEL,
      "--state",
      "open",
      "--json",
      "number,headRefName,author",
    ]),
  ) as Array<{ number: number; headRefName: string; author: { login: string } }>;
  if (prs.length === 0) return skip("No open release PR.");
  if (prs.length > 1) return skip(`Found ${prs.length} open release PRs; refusing to guess.`);
  const [pr] = prs;
  if (!BOT_LOGINS.includes(pr.author.login) || !pr.headRefName.startsWith(HEAD_PREFIX)) {
    return skip(
      `::warning::Refusing PR #${pr.number}: not a release-please PR from the Actions bot.`,
    );
  }
  const head = pr.headRefName;
  io.run("git", ["fetch", "--no-tags", "origin", `refs/heads/${head}:refs/remotes/origin/${head}`]);

  const pkg = showFile(io, `origin/${head}`, "package.json");
  const version = pkg ? (JSON.parse(pkg) as { version?: string }).version : undefined;
  if (!version || !SEMVER.test(version)) throw new Error("The release PR has no valid version.");

  const onMain = showFile(io, "origin/main", RELEASES_FILE);
  if (onMain && releaseKeys(onMain).includes(version)) {
    return skip(`main already has a release note for ${version}; nothing to draft.`);
  }

  const changelog = showFile(io, `origin/${head}`, "CHANGELOG.md");
  if (!changelog) throw new Error("The release PR has no CHANGELOG.md.");
  const section = parseChangelogSection(changelog);
  if (section.version !== version) {
    // release-please writes both in one commit; a mismatch means the branch is mid-update.
    return skip(
      `The changelog's top section is ${section.version}, not ${version}; nothing to draft.`,
    );
  }
  const clean = (lines: string[]) => lines.map(stripMarkers).filter(Boolean);
  const [sectionFeatures, sectionFixes] = [clean(section.features), clean(section.fixes)];
  const bullets = capBullets(sectionFeatures, sectionFixes);
  if (bullets.length === 0) {
    return skip(`${version} has no features or fixes; nothing to draft.`);
  }
  const features = bullets.slice(0, Math.min(sectionFeatures.length, bullets.length));
  const fixes = bullets.slice(features.length);
  const hash = draftInputHash(version, features, fixes);

  io.output("pr", String(pr.number));
  io.output("head", head);
  io.output("version", version);
  io.output("hash", hash);
  io.output("bullets", bullets.map((b) => `- ${b}`).join("\n"));

  const stored = findMarkedComment(io, String(pr.number));
  const draft = stored ? readStoredDraft(stored.body) : null;
  if (draft && draft.hash === hash && draft.entry !== undefined) {
    io.log("The changelog input is unchanged; reusing the stored draft.");
    io.output("reuse", "true");
    io.output("note", JSON.stringify(draft.entry));
  } else {
    io.output("reuse", "false");
    io.log(`Drafting from ${bullets.length} changelog lines.`);
  }
  io.output("draft", "true");
}

/**
 * Step 7: parse and validate the action's structured output (from
 * `STRUCTURED_OUTPUT`). Sets `ok`, `note` (the canonical JSON, `null` for
 * "nothing to say"), and `reasons` (fixed phrases, one per line). Logs only
 * the reasons.
 */
export function check(io: Io): void {
  const result = checkReasons(io.env.STRUCTURED_OUTPUT);
  if (result.ok) {
    io.output("ok", "true");
    io.output("note", JSON.stringify(result.note));
    io.output("reasons", "");
    io.log(
      result.note === null
        ? "The draft says there is nothing to announce."
        : "The draft passed the checks.",
    );
    return;
  }
  io.output("ok", "false");
  io.output("note", "");
  io.output("reasons", result.reasons.join("\n"));
  io.log(`The draft failed ${result.reasons.length} check(s):`);
  for (const reason of result.reasons) io.log(`- ${reason}`);
}

type CheckResult = { ok: true; note: ReleaseNote | null } | { ok: false; reasons: string[] };

/** Validates the action's raw structured output. */
export function checkReasons(raw: string | undefined): CheckResult {
  if (!raw || !raw.trim()) return { ok: false, reasons: ["the run returned no output"] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reasons: ["the output is not JSON"] };
  }
  if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
    const { headline, items } = parsed as Record<string, unknown>;
    if (headline === null) {
      return Array.isArray(items) && items.length === 0
        ? { ok: true, note: null }
        : { ok: false, reasons: ["a null headline has items"] };
    }
  }
  const reasons = validateReleaseNote(parsed);
  if (reasons.length > 0) return { ok: false, reasons };
  const { headline, items } = parsed as ReleaseNote;
  return { ok: true, note: { headline, items } };
}

/** Parses the `NOTE` handed to `write` and `comment`: validated JSON, or `null`. */
export function parseNote(raw: string | undefined): { note: ReleaseNote | null } | null {
  if (!raw) return null;
  const result = checkReasons(raw === "null" ? '{"headline":null,"items":[]}' : raw);
  return result.ok ? { note: result.note } : null;
}

/**
 * Step 9: write the entry into the release branch (already checked out),
 * format it, run the content test, and commit and push if the file changed.
 * Sets `written=true` when the branch holds the entry.
 */
export function write(io: Io): void {
  const notWritten = (message: string) => {
    io.log(message);
    io.output("written", "false");
  };
  const version = requireEnv(io, "VERSION", SEMVER);
  const head = requireEnv(io, "HEAD_BRANCH", new RegExp(`^${HEAD_PREFIX}[\\w.-]*$`));
  const parsed = parseNote(io.env.NOTE);
  if (!parsed) return notWritten("No valid note to write.");
  const before = io.readFile(RELEASES_FILE);
  io.writeFile(RELEASES_FILE, insertReleaseNote(before, version, parsed.note));
  try {
    io.run("pnpm", ["exec", "oxfmt", RELEASES_FILE]);
    io.run("pnpm", ["exec", "vitest", "run", CONTENT_TEST]);
  } catch {
    io.writeFile(RELEASES_FILE, before);
    return notWritten(
      "The drafted entry failed the format or content check; leaving the branch unchanged.",
    );
  }
  const changed = io.run("git", ["status", "--porcelain", "--", RELEASES_FILE]).trim() !== "";
  if (changed) {
    io.run("git", [
      "-c",
      `user.name=${BOT_NAME}`,
      "-c",
      `user.email=${BOT_EMAIL}`,
      "commit",
      "-m",
      `docs(content): draft release notes for ${version}`,
      "--",
      RELEASES_FILE,
    ]);
    io.run("git", ["push", "origin", `HEAD:refs/heads/${head}`]);
    io.log(`Committed the ${version} release note to the release branch.`);
  } else {
    io.log(`The release branch already has this ${version} release note.`);
  }
  io.output("written", "true");
}

/**
 * Steps 9 and 10: create or update the one marked comment, with the draft
 * when `WRITTEN` is true, and the no-note text otherwise.
 */
export function comment(io: Io): void {
  const pr = requireEnv(io, "PR", /^\d+$/);
  const version = requireEnv(io, "VERSION", SEMVER);
  const parsed = io.env.WRITTEN === "true" ? parseNote(io.env.NOTE) : null;
  const body = parsed
    ? draftCommentBody(version, requireEnv(io, "HASH", /^[0-9a-f]{64}$/), parsed.note)
    : noNoteCommentBody(version);
  const existing = findMarkedComment(io, pr);
  if (existing) {
    io.run("gh", [
      "api",
      "--method",
      "PATCH",
      `repos/${repo(io)}/issues/comments/${existing.id}`,
      "-f",
      `body=${body}`,
    ]);
  } else {
    io.run("gh", [
      "api",
      "--method",
      "POST",
      `repos/${repo(io)}/issues/${pr}/comments`,
      "-f",
      `body=${body}`,
    ]);
  }
  io.log(parsed ? "Posted the draft comment." : "Posted the no-note comment.");
}
