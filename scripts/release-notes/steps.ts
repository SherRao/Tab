/**
 * The release-notes drafting workflow's deterministic steps (design.md,
 * Decision 2, of the release-notifications change), the `/release-notes`
 * comment gate, and the `Release note` commit status. `apply.ts` runs them from
 * the command line; the tests run them with a fake `Io`. `prepare`, `verify`,
 * `write`, and `comment` run in different jobs from `input` and `check`, so
 * they read everything from the environment and validate it again. No step
 * checks out the release branch: its files are read and written as text
 * through the contents API.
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
const CONTENT_TEST = "src/content/__tests__/release-notes.test.ts";
export const MARKER = "<!-- release-notes-draft -->";
/** The comment that starts a draft on the release PR. */
export const COMMAND = "/release-notes";
/** The commit status a ruleset requires before the release PR can merge. */
export const STATUS_CONTEXT = "Release note";
const PR_LABEL = "autorelease: pending";
const HEAD_PREFIX = "release-please--branches--main";
const HEAD_BRANCH = new RegExp(`^${HEAD_PREFIX}[\\w.-]*$`);
/** `gh pr list` reports the Actions bot as `app/github-actions`; the REST API as `github-actions[bot]`. */
const BOT_LOGINS = ["app/github-actions", "github-actions[bot]"];
const BOT_NAME = "github-actions[bot]";
const BOT_EMAIL = "41898282+github-actions[bot]@users.noreply.github.com";
const MAX_BULLETS = 40;
const MAX_CHARS = 4000;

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
interface StoredDraft {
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
  "are replaced the next time `main` changes, and the Release note status goes back to " +
  `pending until someone comments \`${COMMAND}\` again; to make wording final, merge a ` +
  "`docs(content)` change to `main` first.";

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
    `Comment \`${COMMAND}\` to try again.`,
  ].join("\n");
}

function requireEnv(io: Io, name: string, pattern: RegExp): string {
  const value = io.env[name];
  if (!value || !pattern.test(value)) throw new Error(`${name} is missing or malformed.`);
  return value;
}

function repo(io: Io): string {
  return requireEnv(io, "GITHUB_REPOSITORY", /^[\w.-]+\/[\w.-]+$/);
}

interface Comment {
  id: number;
  login: string;
  body: string;
}

/** The release PR's marked comment written by the Actions bot, if any. */
function findMarkedComment(io: Io, pr: string): Comment | null {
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

interface ReleasePr {
  number: number;
  head: string;
}

/**
 * The one open release PR: labeled by release-please, opened by the Actions
 * bot from a `release-please--branches--main` branch in this repository.
 * Anything else is refused with the reason to log.
 */
function findReleasePr(io: Io): { pr: ReleasePr } | { pr: null; message: string } {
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
      "number,headRefName,author,isCrossRepository",
    ]),
  ) as Array<{
    number: number;
    headRefName: string;
    author: { login: string };
    isCrossRepository?: boolean;
  }>;
  if (prs.length === 0) return { pr: null, message: "No open release PR." };
  if (prs.length > 1) {
    return { pr: null, message: `Found ${prs.length} open release PRs; refusing to guess.` };
  }
  const [pr] = prs;
  if (
    !BOT_LOGINS.includes(pr.author.login) ||
    !HEAD_BRANCH.test(pr.headRefName) ||
    pr.isCrossRepository !== false
  ) {
    return {
      pr: null,
      message: `::warning::Refusing PR #${pr.number}: not a release-please PR from the Actions bot.`,
    };
  }
  return { pr: { number: pr.number, head: pr.headRefName } };
}

/**
 * The changelog lines a draft is written from: the section's features then
 * fixes, with the prompt's data markers taken out and capped. Empty means the
 * release has nothing people would notice.
 */
function changelogBullets(section: { features: string[]; fixes: string[] }): {
  features: string[];
  fixes: string[];
  bullets: string[];
} {
  const clean = (lines: string[]) => lines.map(stripMarkers).filter(Boolean);
  const [sectionFeatures, sectionFixes] = [clean(section.features), clean(section.fixes)];
  const bullets = capBullets(sectionFeatures, sectionFixes);
  const features = bullets.slice(0, sectionFeatures.length);
  return { features, fixes: bullets.slice(features.length), bullets };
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
  const found = findReleasePr(io);
  if (!found.pr) return skip(found.message);
  const { pr } = found;
  const head = pr.head;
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
  const { features, fixes, bullets } = changelogBullets(section);
  if (bullets.length === 0) {
    return skip(`${version} has no features or fixes; nothing to draft.`);
  }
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
function checkReasons(raw: string | undefined): CheckResult {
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
function parseNote(raw: string | undefined): { note: ReleaseNote | null } | null {
  if (!raw) return null;
  const result = checkReasons(raw === "null" ? '{"headline":null,"items":[]}' : raw);
  return result.ok ? { note: result.note } : null;
}

/** Environment variables that hold a GitHub token. */
const TOKEN_VARS = ["GH_TOKEN", "GITHUB_TOKEN", "GH_ENTERPRISE_TOKEN", "GITHUB_ENTERPRISE_TOKEN"];

/**
 * The environment for a child process: `gh` and `git` (which authenticates
 * through `gh`) keep the token; everything else, such as the formatter and
 * the content test, runs without it.
 */
export function childEnv(
  command: string,
  env: Record<string, string | undefined>,
): Record<string, string | undefined> {
  if (command === "gh" || command === "git") return { ...env };
  return Object.fromEntries(Object.entries(env).filter(([name]) => !TOKEN_VARS.includes(name)));
}

const BLOB = /^[0-9a-f]{40}$/;
const SHA = BLOB;

function toBase64(text: string): string {
  return Buffer.from(text, "utf8").toString("base64");
}

function fromBase64(text: string): string {
  return Buffer.from(text, "base64").toString("utf8");
}

/**
 * Step 9a, in the read-only `verify` job: read the release branch's
 * `releases.ts` as text through the contents API (never a checkout), insert
 * the entry, and put the result in this job's checkout of `main` for `check`
 * to format and test. Sets `ready`, `blob` (the file's blob SHA on the
 * branch), and `current` (its text, base64).
 */
export function prepare(io: Io): void {
  const version = requireEnv(io, "VERSION", SEMVER);
  const head = requireEnv(io, "HEAD_BRANCH", HEAD_BRANCH);
  const parsed = parseNote(io.env.NOTE);
  if (!parsed) {
    io.log("No valid note to write.");
    io.output("ready", "false");
    return;
  }
  const file = JSON.parse(
    io.run("gh", [
      "api",
      `repos/${repo(io)}/contents/${RELEASES_FILE}?ref=${head}`,
      "--jq",
      "{sha, encoding, content} | tostring",
    ]),
  ) as { sha?: unknown; encoding?: unknown; content?: unknown };
  if (typeof file.sha !== "string" || !BLOB.test(file.sha)) {
    throw new Error("The release branch's releases file has no valid blob SHA.");
  }
  if (file.encoding !== "base64" || typeof file.content !== "string") {
    throw new Error("The release branch's releases file came back in an unexpected form.");
  }
  const current = fromBase64(file.content);
  io.writeFile(RELEASES_FILE, insertReleaseNote(current, version, parsed.note));
  io.output("blob", file.sha);
  io.output("current", toBase64(current));
  io.output("ready", "true");
}

/**
 * Step 9b, in the same read-only job with no token in its environment: format
 * the prepared file and run the content test on it (both may load the
 * branch's text, which is why no token is near them). Sets `verified`,
 * `changed` (the formatted text differs from the branch's), and `text` (the
 * formatted text, base64).
 */
export function verify(io: Io): void {
  if (TOKEN_VARS.some((name) => io.env[name])) {
    throw new Error("verify must run without a GitHub token in its environment.");
  }
  const current = fromBase64(io.env.CURRENT ?? "");
  try {
    io.run("pnpm", ["exec", "oxfmt", RELEASES_FILE]);
    io.run("pnpm", ["exec", "vitest", "run", CONTENT_TEST]);
  } catch {
    io.log("The drafted entry failed the format or content check; leaving the branch unchanged.");
    io.output("verified", "false");
    return;
  }
  const text = io.readFile(RELEASES_FILE);
  io.output("changed", String(text !== current));
  io.output("text", toBase64(text));
  io.output("verified", "true");
}

/**
 * Step 9c, in the `publish` job, which checks out nothing but `main` and runs
 * none of the branch's code: commit the verified text to the release branch
 * with the contents API. The PUT names the blob SHA that was read, so it fails
 * if the branch moved since (it never overwrites). Sets `written=true` when the
 * branch holds the entry, and `commit` to the new commit's SHA when it made one.
 */
export function write(io: Io): void {
  const notWritten = (message: string) => {
    io.log(message);
    io.output("written", "false");
  };
  const version = requireEnv(io, "VERSION", SEMVER);
  const head = requireEnv(io, "HEAD_BRANCH", HEAD_BRANCH);
  if (!parseNote(io.env.NOTE)) return notWritten("No valid note to write.");
  if (io.env.VERIFIED !== "true") return notWritten("The entry wasn't verified; not writing it.");
  const text = fromBase64(io.env.TEXT ?? "");
  if (!releaseKeys(text).includes(version)) {
    return notWritten(`The verified file has no ${version} entry; not writing it.`);
  }
  if (io.env.CHANGED !== "true") {
    io.log(`The release branch already has this ${version} release note.`);
    io.output("written", "true");
    return;
  }
  const blob = requireEnv(io, "BLOB", BLOB);
  let commit: string;
  try {
    commit = io
      .run("gh", [
        "api",
        "--method",
        "PUT",
        `repos/${repo(io)}/contents/${RELEASES_FILE}`,
        "-f",
        `message=docs(content): draft release notes for ${version}`,
        "-f",
        `content=${toBase64(text)}`,
        "-f",
        `sha=${blob}`,
        "-f",
        `branch=${head}`,
        "-f",
        `committer[name]=${BOT_NAME}`,
        "-f",
        `committer[email]=${BOT_EMAIL}`,
        "-f",
        `author[name]=${BOT_NAME}`,
        "-f",
        `author[email]=${BOT_EMAIL}`,
        "--jq",
        ".commit.sha",
      ])
      .trim();
  } catch {
    // 409 or 422: the branch moved (release-please rewrote it) since the file was read.
    return notWritten("The release branch changed since the draft read it; not writing the note.");
  }
  if (!SHA.test(commit)) return notWritten("The contents API returned no commit.");
  io.log(`Committed the ${version} release note to the release branch.`);
  io.output("commit", commit);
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
  const [method, path] = existing
    ? ["PATCH", `repos/${repo(io)}/issues/comments/${existing.id}`]
    : ["POST", `repos/${repo(io)}/issues/${pr}/comments`];
  io.run("gh", ["api", "--method", method, path, "-f", `body=${body}`]);
  io.log(parsed ? "Posted the draft comment." : "Posted the no-note comment.");
}

/** Whether a comment is exactly the draft command, ignoring surrounding whitespace. */
export function isReleaseNotesCommand(body: string | undefined): boolean {
  return (body ?? "").trim() === COMMAND;
}

/** Repository roles that may start a draft. `permission` reports maintain as write. */
const WRITE_ROLES = ["admin", "maintain", "write"];
/** A GitHub user login; bots (`name[bot]`) never match. */
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

/** Whether `login` has write, maintain, or admin access to the repository, by GitHub's API. */
export function hasWriteAccess(io: Io, login: string): boolean {
  if (!LOGIN.test(login)) return false;
  let out: string;
  try {
    out = io.run("gh", [
      "api",
      `repos/${repo(io)}/collaborators/${login}/permission`,
      "--jq",
      "{permission, role_name} | tostring",
    ]);
  } catch {
    // Not a collaborator (404), or the lookup failed: either way, not allowed.
    return false;
  }
  try {
    const { permission, role_name: role } = JSON.parse(out) as {
      permission?: unknown;
      role_name?: unknown;
    };
    return [permission, role].some((value) => WRITE_ROLES.includes(String(value)));
  } catch {
    return false;
  }
}

/**
 * Decides whether this run may draft. A manual dispatch may (GitHub already
 * requires write access to dispatch). A comment may only when its body is
 * exactly `/release-notes`, its author has write access by the API, and it is
 * on the open release PR. Sets `ok`; never throws for a refused comment.
 */
export function authorize(io: Io): void {
  const refuse = (message: string) => {
    io.log(message);
    io.output("ok", "false");
  };
  const event = io.env.EVENT_NAME;
  if (event === "workflow_dispatch") {
    io.log("Started by hand.");
    io.output("ok", "true");
    return;
  }
  if (event !== "issue_comment") return refuse(`Ignoring the ${event ?? "unknown"} event.`);
  if (!isReleaseNotesCommand(io.env.COMMENT_BODY)) {
    return refuse(`The comment is not exactly ${COMMAND}; ignoring it.`);
  }
  const prNumber = io.env.COMMENT_PR ?? "";
  if (!/^\d+$/.test(prNumber)) return refuse("The comment is not on a pull request.");
  const author = io.env.COMMENT_AUTHOR ?? "";
  if (!hasWriteAccess(io, author)) {
    return refuse(
      `${LOGIN.test(author) ? author : "The commenter"} doesn't have write access; ignoring the comment.`,
    );
  }
  const found = findReleasePr(io);
  if (!found.pr) return refuse(found.message);
  if (found.pr.number !== Number(prNumber)) {
    return refuse(`#${prNumber} is not the open release PR (#${found.pr.number}); ignoring it.`);
  }
  io.log(`${author} asked for the release note on #${prNumber}.`);
  io.output("ok", "true");
}

export interface ReleaseStatus {
  state: "success" | "pending" | "failure";
  description: string;
}

/** What the release PR's files say, read at one commit. Text is data only. */
export interface ReleaseFiles {
  version: string;
  releases: string | null;
  changelog: string | null;
}

export const STATUS = {
  notRelease: { state: "success", description: "Not a release PR" },
  hasEntry: { state: "success", description: "The release note is in this PR" },
  noChanges: { state: "success", description: "No user-facing changes" },
  waiting: {
    state: "pending",
    description: `Comment ${COMMAND} when you are ready to merge`,
  },
  failed: {
    state: "failure",
    description: `No note was drafted. Comment ${COMMAND} to try again`,
  },
} as const satisfies Record<string, ReleaseStatus>;

/**
 * The `Release note` status for a PR: `null` files means it isn't the release
 * PR. The release PR passes once `releaseNotes` has its version's key (a note
 * or an explicit null), or when its changelog has no features or fixes, and
 * waits for `/release-notes` otherwise; after a failed draft it fails instead.
 */
export function releaseNoteStatus(files: ReleaseFiles | null, draftFailed = false): ReleaseStatus {
  if (!files) return STATUS.notRelease;
  if (files.releases && releaseKeys(files.releases).includes(files.version)) {
    return STATUS.hasEntry;
  }
  if (files.changelog) {
    try {
      const section = parseChangelogSection(files.changelog);
      if (section.version === files.version && changelogBullets(section).bullets.length === 0) {
        return STATUS.noChanges;
      }
    } catch {
      // No release section: there is nothing to judge, so it waits for a person.
    }
  }
  return draftFailed ? STATUS.failed : STATUS.waiting;
}

/** A file's text at a commit, through the contents API, so nothing is checked out. */
function readAt(io: Io, sha: string, path: string): string | null {
  try {
    return io.run("gh", [
      "api",
      "-H",
      "Accept: application/vnd.github.raw",
      `repos/${repo(io)}/contents/${path}?ref=${sha}`,
    ]);
  } catch {
    return null;
  }
}

function releaseFilesAt(io: Io, sha: string): ReleaseFiles {
  const pkg = readAt(io, sha, "package.json");
  let version: unknown;
  try {
    version = pkg ? (JSON.parse(pkg) as { version?: unknown }).version : undefined;
  } catch {
    version = undefined;
  }
  if (typeof version !== "string" || !SEMVER.test(version)) {
    throw new Error("The release PR has no valid version.");
  }
  return {
    version,
    releases: readAt(io, sha, RELEASES_FILE),
    changelog: readAt(io, sha, "CHANGELOG.md"),
  };
}

function postStatus(io: Io, sha: string, status: ReleaseStatus): void {
  const args = [
    "api",
    "--method",
    "POST",
    `repos/${repo(io)}/statuses/${sha}`,
    "-f",
    `state=${status.state}`,
    "-f",
    `context=${STATUS_CONTEXT}`,
    "-f",
    `description=${status.description}`,
  ];
  const { GITHUB_SERVER_URL: server, GITHUB_RUN_ID: run } = io.env;
  if (server && /^https:\/\/[\w.-]+$/.test(server) && run && /^\d+$/.test(run)) {
    args.push("-f", `target_url=${server}/${repo(io)}/actions/runs/${run}`);
  }
  io.run("gh", args);
  io.log(`${STATUS_CONTEXT}: ${status.state} on ${sha} (${status.description}).`);
}

/**
 * Posts the `Release note` commit status. With `PR_HEAD_SHA` (a pull request
 * event), it judges that PR: anything but the release PR passes. Without it,
 * it finds the open release PR and judges `HEAD_SHA` (the commit just pushed)
 * or the branch's tip. `DRAFT_FAILED=true` turns waiting into failure.
 */
export function status(io: Io): void {
  const draftFailed = io.env.DRAFT_FAILED === "true";
  if (io.env.PR_HEAD_SHA !== undefined) {
    const sha = requireEnv(io, "PR_HEAD_SHA", SHA);
    const isRelease =
      io.env.PR_HEAD_REPO === repo(io) &&
      HEAD_BRANCH.test(io.env.PR_HEAD_REF ?? "") &&
      BOT_LOGINS.includes(io.env.PR_AUTHOR ?? "");
    postStatus(io, sha, releaseNoteStatus(isRelease ? releaseFilesAt(io, sha) : null, draftFailed));
    return;
  }
  const found = findReleasePr(io);
  if (!found.pr) {
    io.log(found.message);
    return;
  }
  const sha = io.env.HEAD_SHA
    ? requireEnv(io, "HEAD_SHA", SHA)
    : io
        .run("gh", [
          "api",
          `repos/${repo(io)}/git/ref/heads/${found.pr.head}`,
          "--jq",
          ".object.sha",
        ])
        .trim();
  if (!SHA.test(sha)) throw new Error("The release branch has no valid head commit.");
  postStatus(io, sha, releaseNoteStatus(releaseFilesAt(io, sha), draftFailed));
}

/**
 * Stops the release before it reaches `live`: `RELEASE_SHA` (the release commit on
 * main) must pass the `Release note` rules, read at that commit. A ruleset can be
 * bypassed by an admin, so this is the check that keeps a note-less release off
 * production.
 */
export function gate(io: Io): void {
  const sha = requireEnv(io, "RELEASE_SHA", SHA);
  const result = releaseNoteStatus(releaseFilesAt(io, sha));
  if (result.state !== "success") {
    throw new Error(`Not released: ${result.description}.`);
  }
  io.log(`Release note gate passed on ${sha}: ${result.description}.`);
}
