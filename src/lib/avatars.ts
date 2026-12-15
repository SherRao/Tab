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
 * account shows an initial; an account shows its preset if it names a known
 * one, and otherwise its generated identicon.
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
  return { kind: "identicon", ...identicon(userId) };
}

/** The main hue of a picture (OKLCH degrees), or null for an initial. */
export function avatarHue(source: AvatarSource): number | null {
  if (source.kind === "identicon") return IDENTICON_PALETTE[source.color]?.hue ?? null;
  if (source.kind === "preset") return AVATAR_PRESET_HUES[source.slug];
  return null;
}

/**
 * The same picture drawn in a person's color on a tab. A preset is artwork and
 * keeps its own colors; their name still shows in the color.
 */
export function inColor(source: AvatarSource, color: number | undefined): AvatarSource {
  if (color == null || source.kind === "preset") return source;
  return { ...source, color };
}
