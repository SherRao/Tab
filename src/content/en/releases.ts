import type { ReleaseNote } from "@/lib/release-note-rules";

export type { ReleaseNote };

/**
 * What changed for people, per release, newest first. A missing or null entry
 * is not announced. The release workflow drafts an entry onto the release PR
 * from its changelog; a person reviews it in the PR and merges to publish it.
 * Every entry must pass `validateReleaseNote` (see the content test).
 */
export const releaseNotes: Record<string, ReleaseNote | null> = {};
