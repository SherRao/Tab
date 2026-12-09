import { isPresetSlug, type AvatarPreset } from "@/lib/avatar-presets";

/**
 * What to draw for a person: a plain, serializable description that server and
 * client components can both pass to `ui/avatar`.
 */
export type AvatarSource =
  | { kind: "initial"; letter: string }
  | { kind: "preset"; slug: AvatarPreset; src: string }
  | { kind: "identicon"; userId: number };

const PRESET_PREFIX = "preset:";

/** The stored `users.avatar` value for a preset. */
export function presetValue(slug: AvatarPreset): string {
  return `${PRESET_PREFIX}${slug}`;
}

/** The preset a stored value names, or null for the identicon or an unknown value. */
export function presetFromValue(avatar: string | null | undefined): AvatarPreset | null {
  if (!avatar?.startsWith(PRESET_PREFIX)) return null;
  const slug = avatar.slice(PRESET_PREFIX.length);
  return isPresetSlug(slug) ? slug : null;
}

/** First character of the trimmed name, uppercased, kept whole if it's an emoji. */
function initialOf(name: string): string {
  const [first] = Array.from(name.trim());
  return first ? first.toLocaleUpperCase() : "?";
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
  if (slug) return { kind: "preset", slug, src: `/avatars/${slug}.webp` };
  return { kind: "identicon", userId };
}
