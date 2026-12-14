## Why

Tab stores accounts, emails, and shared expense data, and sends email and page-view data to outside
services. There is nowhere for a person (or a sign-in provider reviewing the app) to read what is
kept and who handles it.

## What Changes

- Add a public `/privacy` page: short, plain-language, readable signed out, using the shared header
  and footer.
- Add a "Privacy" link to both footers.
- Copy lives in `src/content/en/privacy.ts`; the page title in `content/en/meta.ts`.

## Capabilities

### New Capabilities

- `privacy-policy`: the public privacy page and its footer links.

## Impact

- New route `src/app/(app)/privacy`, content module, and `ui/privacy-link`.
- `site-footer.tsx` and `landing-footer.tsx` gain the link.
- No schema, money, or access change. The page states current behavior and must be updated when
  stored data, cookies, or outside services change.
