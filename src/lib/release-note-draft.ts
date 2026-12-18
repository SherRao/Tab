import { createHash } from "node:crypto";
import type { ReleaseNote } from "@/lib/release-note-rules";

/**
 * The release workflow's pure steps for drafting a release note: reading the
 * top changelog section and writing an entry into `releaseNotes`. No model
 * code and no copy; `scripts/release-notes/apply.ts` wires these to git, gh,
 * and the action's output.
 */

export interface ChangelogSection {
  version: string;
  features: string[];
  fixes: string[];
}

/** A trailing group of links release-please adds: ` ([#376](…))`, ` ([7c2d27f](…))`. */
const TRAILING_LINKS = /(?:\s*\(\[[^\]]*\]\([^)]*\)\))+\s*$/;
/** Any other markdown link keeps only its text. */
const INLINE_LINK = /\[([^\]]*)\]\([^)]*\)/g;
/** release-please writes a commit's scope as `**scope:** `. */
const BOLD_SCOPE = /^\*\*([^*]+?):\*\*\s*/;

function cleanBullet(text: string): string {
  return text
    .replace(TRAILING_LINKS, "")
    .replace(INLINE_LINK, "$1")
    .replace(BOLD_SCOPE, "$1: ")
    .trim();
}

/**
 * The first `## [x.y.z]` section of a release-please changelog: its version
 * and the bullets under `### Features` and `### Bug Fixes`, with link groups
 * removed and `**scope:**` written as `scope:`. Other `###` sections are
 * ignored. Throws when there is no `## [` heading.
 */
export function parseChangelogSection(markdown: string): ChangelogSection {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith("## ["));
  if (start === -1) throw new Error("No release section in the changelog.");
  const version = /^## \[([^\]]+)\]/.exec(lines[start])![1];

  const features: string[] = [];
  const fixes: string[] = [];
  let into: string[] | null = null;
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## ")) break;
    if (line.startsWith("### ")) {
      const heading = line.slice(4).trim();
      into = heading === "Features" ? features : heading === "Bug Fixes" ? fixes : null;
      continue;
    }
    if (into && line.startsWith("* ")) {
      const bullet = cleanBullet(line.slice(2));
      if (bullet) into.push(bullet);
    }
  }
  return { version, features, fixes };
}

const DECLARATION = "export const releaseNotes";

function entryLines(version: string, note: ReleaseNote | null): string[] {
  const key = JSON.stringify(version);
  if (note === null) return [`  ${key}: null,`];
  return [
    `  ${key}: {`,
    `    headline: ${JSON.stringify(note.headline)},`,
    `    items: [`,
    ...note.items.map((item) => `      ${JSON.stringify(item)},`),
    `    ],`,
    `  },`,
  ];
}

/**
 * `source` (the text of `src/content/en/releases.ts`) with `version`'s entry
 * set to `note`: any existing block for that key is removed (a one-line
 * `null`, or an object through its closing `  },`), and the new block goes on
 * the line after the `releaseNotes` declaration, newest first. Running it
 * twice with the same note gives the same text.
 */
export function insertReleaseNote(
  source: string,
  version: string,
  note: ReleaseNote | null,
): string {
  const lines = source.split("\n");
  const keyStart = `  ${JSON.stringify(version)}:`;

  const at = lines.findIndex((line) => line.startsWith(keyStart));
  if (at !== -1) {
    let end = at;
    if (lines[at].trimEnd().endsWith("{")) {
      end = lines.findIndex((line, i) => i > at && /^ {2}\},?$/.test(line));
      if (end === -1) throw new Error("The release note's block has no closing line.");
    }
    lines.splice(at, end - at + 1);
  }

  const decl = lines.findIndex((line) => line.startsWith(DECLARATION));
  if (decl === -1) throw new Error("No releaseNotes declaration.");
  // An empty object is written on one line (`= {};`); open it up first.
  if (lines[decl].trimEnd().endsWith("{};")) {
    lines.splice(decl, 1, lines[decl].replace(/\{\};\s*$/, "{"), "};");
  }
  lines.splice(decl + 1, 0, ...entryLines(version, note));
  return lines.join("\n");
}

/** A stable fingerprint of the drafting input, so an unchanged changelog reuses its draft. */
export function draftInputHash(version: string, features: string[], fixes: string[]): string {
  return createHash("sha256").update(JSON.stringify({ version, features, fixes })).digest("hex");
}
