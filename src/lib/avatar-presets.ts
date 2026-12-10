/**
 * Preset profile pictures, in picker order. Each slug has a file at
 * `public/avatars/<slug>.webp` (credits in `public/avatars/CREDITS.md`).
 * Slugs are identifiers, not copy: picker labels live in `content/en/account.ts`.
 */
export const AVATAR_PRESETS = [
  "otter",
  "fox",
  "cat",
  "shiba",
  "rabbit",
  "bear",
  "panda",
  "penguin",
  "owl",
  "frog",
  "red-panda",
  "capybara",
  "whale",
  "duck",
  "sheep",
  "lion",
  "tiger",
  "hamster",
  "octopus",
  "flamingo",
  "monkey",
  "giraffe",
  "alpaca",
  "cow",
] as const;

export type AvatarPreset = (typeof AVATAR_PRESETS)[number];

export function isPresetSlug(value: string): value is AvatarPreset {
  return (AVATAR_PRESETS as readonly string[]).includes(value);
}
