# Tasks

## 1. Steps

- [x] 1.1 Add `src/lib/signup-steps.ts` (`stepOfError`) with `src/lib/__tests__/signup-steps.test.ts`. Verify: the test covers every `SignUpError`.
- [x] 1.2 In `src/components/auth/sign-up-form.tsx` and `src/content/en/auth.ts`, split the form into the three steps with the navigation and no-JavaScript fallback in design.md. Extend `src/components/auth/__tests__/sign-up-form.test.ts` (static markup: every field is rendered, later steps are hidden, the `<noscript>` style is there). Verify: tests pass.
- [x] 1.3 Check `src/components/auth/sign-up-form.tsx` in a browser at phone and desktop width: Next, Enter, Back, Skip, Create account, a taken username, a bad handle, and JavaScript off. Verify: results match `specs/authentication/spec.md`.

## 2. Finish

- [x] 2.1 Update the signup notes in `AGENTS.md`. Verify: they match the code.
- [x] 2.2 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build` with `POSTGRES_URL` set. Verify: all pass.
