import pkg from "../../package.json";

/**
 * The release this build ships. release-please bumps package.json's version in the same commit it tags, and that
 * commit is what gets merged into `live`, so the version here always matches the GitHub release.
 */
export const release = {
  version: pkg.version,
  tag: `v${pkg.version}`,
  url: `https://github.com/SherRao/Tab/releases/tag/v${pkg.version}`,
} as const;
