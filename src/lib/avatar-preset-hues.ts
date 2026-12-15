import type { AvatarPreset } from "@/lib/avatar-presets";

/**
 * Main hue of each preset picture (OKLCH degrees), read by `pictureHue` from
 * `public/avatars/<slug>.webp` at 48px. Recorded so pages never decode images;
 * `avatar-preset-hues.test.ts` reads every file again and fails on a mismatch,
 * so a new or redrawn preset needs its hue updated here.
 */
export const AVATAR_PRESET_HUES: Record<AvatarPreset, number | null> = {
  otter: 191,
  fox: 49,
  cat: 29,
  shiba: 264,
  rabbit: 339,
  bear: 54,
  panda: 80,
  penguin: 28,
  owl: 10,
  frog: 116,
  "red-panda": 43,
  capybara: 51,
  whale: 36,
  duck: 53,
  sheep: 124,
  lion: 79,
  tiger: 53,
  hamster: 77,
  octopus: 187,
  flamingo: 294,
  monkey: 257,
  giraffe: 209,
  alpaca: 232,
  cow: 37,
};
