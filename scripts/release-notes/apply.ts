/**
 * The release-note workflow steps, run as `pnpm exec tsx
 * scripts/release-notes/apply.ts <authorize|input|check|write|comment|status>`.
 * In `.github/workflows/draft-release-notes.yml`, `authorize` gates a
 * `/release-notes` comment, `input` and `check` run in its read-only `draft`
 * job, and `write`, `comment`, and `status` in its `publish` job, from the
 * environment that job sets from `draft`'s outputs. `status` also runs from
 * `release-note-status.yml` and `release.yml`. No model code: the model runs
 * in the workflow's claude-code-action step, and its structured output
 * reaches `check` only through `STRUCTURED_OUTPUT`.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { authorize, check, comment, formatOutput, input, type Io, status, write } from "./steps";

const io: Io = {
  run: (command, args) =>
    execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }),
  readFile: (path) => fs.readFileSync(path, "utf8"),
  writeFile: (path, text) => fs.writeFileSync(path, text),
  env: process.env,
  output: (name, value) => {
    const file = process.env.GITHUB_OUTPUT;
    if (file) fs.appendFileSync(file, formatOutput(name, value));
  },
  log: (message) => console.log(message),
};

const steps: Record<string, (io: Io) => void> = {
  authorize,
  input,
  check,
  write,
  comment,
  status,
};
const step = steps[process.argv[2] ?? ""];
if (!step) {
  console.error("Usage: apply.ts <authorize|input|check|write|comment|status>");
  process.exit(2);
}
step(io);
