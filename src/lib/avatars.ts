import { isPresetSlug, type AvatarPreset } from "@/lib/avatar-presets";
import { AVATAR_PRESET_HUES } from "@/lib/avatar-preset-hues";
import { IDENTICON_PALETTE, identicon, type Identicon } from "@/lib/identicon";

/**
 * What to draw for a person: a plain, serializable description that server and
 * client components can both pass to `ui/avatar`.
 */
export type AvatarSource =
  /** `color` indexes `IDENTICON_PALETTE`; without one the square is neutral. */
  | { kind: "initial"; letter: string; color?: number }
  | { kind: "preset"; slug: AvatarPreset; src: string }
  | { kind: "upload"; src: string }
  /** The drawn grid, not the account id, so ids never reach the client. */
  | ({ kind: "identicon" } & Identicon);

const PRESET_PREFIX = "preset:";

/** The stored `users.avatar` value for a preset. */
export function presetValue(slug: AvatarPreset): string {
  return `${PRESET_PREFIX}${slug}`;
}

/** What to draw for a preset, served from the app's own origin. */
export function presetSource(slug: AvatarPreset): AvatarSource {
  return { kind: "preset", slug, src: `/avatars/${slug}.webp` };
}

/** The preset a stored value names, or null for the identicon or an unknown value. */
export function presetFromValue(avatar: string | null | undefined): AvatarPreset | null {
  if (!avatar?.startsWith(PRESET_PREFIX)) return null;
  const slug = avatar.slice(PRESET_PREFIX.length);
  return isPresetSlug(slug) ? slug : null;
}

/** Largest picture file accepted. Vercel refuses a request body over 4.5 MB. */
export const AVATAR_MAX_BYTES = 4 * 1024 * 1024;

/** What the profile form sends to keep the stored upload. It never sends a key. */
export const KEEP_UPLOAD = "upload";

const UPLOAD_PREFIX = "upload:";
/** 16 random bytes as hex, then the picture's main hue when it has one. */
const UPLOAD_KEY = /^[0-9a-f]{32}(?:-(\d{1,3}))?$/;

/** Whether `key` can name an uploaded picture. Nothing else may reach storage. */
export function isUploadKey(key: string): boolean {
  const match = UPLOAD_KEY.exec(key);
  return match != null && (match[1] == null || Number(match[1]) < 360);
}

/** The key for a new upload, from 32 random hex digits and the picture's hue. */
export function uploadKey(random: string, hue: number | null): string {
  // `pictureHue` rounds, so it can answer 360.
  return hue == null ? random : `${random}-${hue % 360}`;
}

/** The stored `users.avatar` value for an uploaded picture. */
export function uploadValue(key: string): string {
  return `${UPLOAD_PREFIX}${key}`;
}

/** The key of the upload a stored value names, or null when it names none. */
export function uploadFromValue(avatar: string | null | undefined): string | null {
  if (!avatar?.startsWith(UPLOAD_PREFIX)) return null;
  const key = avatar.slice(UPLOAD_PREFIX.length);
  return isUploadKey(key) ? key : null;
}

/** What to draw for an upload, served by `api/avatars/[key]` on the app's own origin. */
export function uploadSource(key: string): AvatarSource {
  return { kind: "upload", src: `/api/avatars/${key}` };
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** The first user-perceived character of `text`, so emoji sequences and flags stay whole. */
function firstGrapheme(text: string): string | undefined {
  return graphemes.segment(text)[Symbol.iterator]().next().value?.segment;
}

/**
 * First character of the trimmed name, uppercased. Uppercasing can grow a
 * letter ("ß" becomes "SS"), so only the first character of the result is kept.
 */
function initialOf(name: string): string {
  const first = firstGrapheme(name.trim());
  return first ? (firstGrapheme(first.toLocaleUpperCase()) ?? first) : "?";
}

/**
 * Pick the picture for an account or participant. A participant with no
 * account shows an initial; an account shows its upload or a known preset if it
 * names one, and otherwise its generated identicon.
 */
export function resolveAvatar({
  userId,
  avatar,
  name,
}: {
  userId: number | null;
  avatar: string | null;
  name: string;
}): AvatarSource {
  if (userId == null) return { kind: "initial", letter: initialOf(name) };
  const slug = presetFromValue(avatar);
  if (slug) return presetSource(slug);
  const key = uploadFromValue(avatar);
  if (key) return uploadSource(key);
  return { kind: "identicon", ...identicon(userId) };
}

/** The main hue of a picture (OKLCH degrees), or null for an initial or a grey picture. */
export function avatarHue(source: AvatarSource): number | null {
  if (source.kind === "identicon") return IDENTICON_PALETTE[source.color].hue;
  if (source.kind === "preset") return AVATAR_PRESET_HUES[source.slug];
  if (source.kind === "upload") {
    const hue = /-(\d+)$/.exec(source.src)?.[1];
    return hue == null ? null : Number(hue);
  }
  return null;
}

/**
 * The same picture drawn in a person's color on a tab. A preset or an upload
 * keeps its own colors; their name still shows in the color.
 */
export function inColor(source: AvatarSource, color: number | undefined): AvatarSource {
  if (color == null || source.kind === "preset" || source.kind === "upload") return source;
  return { ...source, color };
}
