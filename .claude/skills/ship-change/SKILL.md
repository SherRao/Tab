---
name: ship-change
description: Take an idea through OpenSpec explore and propose, then apply, clean up, verify, and open a PR. Each automated step runs in its own subagent with its own model.
argument-hint: <idea or change-name> [step=model ...] [auto]  e.g. apply=fable slop=haiku
disable-model-invocation: true
---

# Ship change

Runs the idea-to-PR workflow for one OpenSpec change. The main session is the
orchestrator: it runs explore itself (it's a conversation), spawns one subagent
per automated step, in order, checks each result before moving on, and stops at
the first failure. Subagents can't spawn subagents, so this skill must run in
the main session.

## Model table (edit here, or override per run)

| Step key   | Subagent model | Effort | Job |
|------------|----------------|--------|-----|
| `propose`  | `sonnet` | `medium` | Run `/opsx:propose` for the idea that explore settled |
| `proposal` | `sonnet` | `medium` | Run `ai-slop-cleaner` over the change's proposal artifacts |
| `apply`    | `opus`   | `medium` | Run `/opsx:apply <change>` |
| `unslop`   | `sonnet` | `medium` | Run `unslop` on UI files changed by apply (skipped if none) |
| `slop`     | `sonnet` | `medium` | Run `ai-slop-cleaner` over the whole branch diff |

Per-run overrides come from the arguments, for example
`/ship-change add-expense-tags apply=fable slop=haiku`. A bare model name
(`sonnet`, `opus`, `haiku`, `fable`) sets the model, and `effort=<level>`
sets effort for that step. Anything not overridden uses the table. Echo the
resolved table before starting so the run is recorded.

Argument `auto` skips the approval pause after propose (see step 2).

## Preflight (stop on any failure, change nothing)

1. Read `$ARGUMENTS`. Decide the entry point:
   - If it names an existing `openspec/changes/<name>/`, skip explore and
     propose and start at step 3 (`proposal`). Say so.
   - Otherwise it's an idea, and the run starts at explore. If there's no
     idea either, ask what to build.
2. `openspec list --json` shows a project root.
3. `git status` is clean, and the current branch is not `main` or `live`.
   If it's `main`, create a branch from `main` once the change name is known
   (`feat/<name>` or `fix/<name>`, matching the change's type). Never commit
   to `main` or `live`. Explore doesn't need the branch, so create it after
   the pause.
4. `gh auth status` succeeds, so the PR can be opened at the end.

## Steps

Run them in order. After each subagent returns, read its report and check the
stated condition before continuing.

0. **Explore (`explore`, main session).** Run `/opsx:explore` with the idea as
   the topic. This is interactive: answer its questions and let the user
   decide. Don't pick the approach for them. Stay here until the user says the
   idea is settled (for example "ready", "propose it").

   Then write a handoff brief. The propose subagent starts with none of this
   conversation, so the brief has to carry it. Show it to the user for a yes:
   - the change name (kebab-case) and a one-line summary;
   - the decisions reached, each with its reason;
   - the options rejected and why, so propose doesn't reopen them;
   - open questions. If any are unresolved, stop and ask before propose runs;
   - the scope boundary: what the change does not do.

   Pass the brief in the propose prompt verbatim. Explore doesn't run in a
   subagent because it needs the user.

1. **Propose (`propose`).** Spawn a subagent with its model and effort. Prompt
   it to run `/opsx:propose <name>` with the agreed summary, and to stop after
   the artifacts exist (`proposal.md`, `design.md`, specs, `tasks.md`), without
   touching code. Check: `openspec validate <name>` passes, and the report
   lists the artifacts. Commit with `docs(openspec): propose <name>`.

2. **Approval pause (main session).** Show the user the proposal's summary and
   the task list, and ask them to review the files. Wait for a go-ahead before
   apply. AGENTS.md asks for review before implementing, so this pause is the
   default. If `auto` was passed, skip the pause and say so in the report.
   On the go-ahead, create the branch (preflight 3) if it's still needed.

3. **Proposal cleanup (`proposal`).** Spawn a subagent with its model and effort
   to run `ai-slop-cleaner` against `openspec/changes/<name>/` (proposal,
   design, specs deltas, tasks). It must keep requirements, scope, and the task
   list's meaning unchanged, and may only delete or tighten prose and
   duplication. It reports what it changed. Check: `openspec validate <name>`
   passes. If the cleaner changed a requirement or removed a task, stop and show
   the diff. Commit with `docs(openspec): tighten <name> proposal`.

4. **Apply (`apply`).** Spawn a subagent with its model and effort. Prompt it to
   run `/opsx:apply <name>`, follow `AGENTS.md`, check each task off in
   `tasks.md` in the same commit as its code, and commit in Conventional
   Commits form (lines wrapped at 100 characters). Check: every task is checked
   off or reported as not doable by an agent, and the report names the commits.

5. **Unslop (`unslop`).** Look at the branch diff against `main`. If no file
   under `src/components/`, `src/app/`, or `src/app/globals.css` changed, skip
   this step and say so. Otherwise spawn a subagent with its model and effort
   to run the `unslop` skill on those UI files only. Behavior, copy in
   `src/content/`, and money logic don't change. Commit with
   `style(<scope>): ...`.

6. **Slop (`slop`).** Spawn a subagent with its model and effort to run
   `ai-slop-cleaner` on the whole branch diff against `main`. It must be
   regression-safe: no behavior change, no removed tests, and no changed money
   math. It reports what it removed. Commit with `refactor(<scope>): ...` only
   if it changed something.

7. **Gate (main session, not a subagent).** Run the definition of done and stop
   at the first failure:
   ```sh
   pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build
   ```
   If the change touched `actions.ts`, `queries.ts`, the schema, or money logic,
   also run the integration tests against the dev database and record that in
   the PR's Testing Notes. Before the final commit, run `/verify`. If anything
   fails, fix it only if the fix is obvious and small. Otherwise stop and report
   the output.

8. **Pull request (main session).** Push the branch. Title: the change's
   Conventional Commit form (the PR title type drives the release). Body: fill in
   `.github/pull_request_template.md` fully. Tick not-applicable boxes rather
   than deleting sections. Say in Implementation Notes which OpenSpec change this
   is and which models ran each step. Don't add a Co-Authored-By trailer or
   "Generated with Claude Code" footer. Open it with
   `gh pr create --title ... --body ...` and print the URL.

## Report

End with one short summary: each step's model and effort, whether it ran or was
skipped and why, whether the approval pause ran or `auto` skipped it, the gate
results, the PR URL, and anything a human must decide. If a step stopped the
run, say which one and why, and say what was already committed.

## Notes

- `ai-slop-cleaner` and `unslop` are user-level skills, so the subagents need
  them installed on this machine.
- The `unslop` skill targets UI design (visual tells). The code-level pass is
  `ai-slop-cleaner`. Keeping `unslop` as a step only makes sense for UI changes,
  which is why it is skipped when no UI file changed.
- Explore needs you in the loop, so a run is never fully unattended from the
  idea. Running it can open a PR, so it is `disable-model-invocation`: only a
  person can start it.
