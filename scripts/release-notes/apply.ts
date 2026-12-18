/**
 * The steps of `.github/workflows/draft-release-notes.yml`, run as
 * `pnpm exec tsx scripts/release-notes/apply.ts <input|check|write|comment>`.
 * `input` and `check` run in its read-only `draft` job; `write` and `comment`
 * in its `publish` job, from the environment that job sets from `draft`'s
 * outputs. No model code: the model runs in the workflow's claude-code-action
 * step, and its structured output reaches `check` only through
 * `STRUCTURED_OUTPUT`.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { check, comment, formatOutput, input, type Io, write } from "./steps";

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

const steps: Record<string, (io: Io) => void> = { input, check, write, comment };
const step = steps[process.argv[2] ?? ""];
if (!step) {
  console.error("Usage: apply.ts <input|check|write|comment>");
  process.exit(2);
}
step(io);
