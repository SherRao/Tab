import type { ReleaseNote } from "@/lib/release-note-rules";

/**
 * What changed for people, per release, newest first. A missing or null entry
 * is not announced. When a maintainer comments `/release-notes` on the release
 * PR, a workflow drafts an entry onto it from its changelog; a person reviews
 * it in the PR and merges to publish it.
 * Every entry must pass `validateReleaseNote` (see the content test).
 */
export const releaseNotes: Record<string, ReleaseNote | null> = {};
