<div align="center">

<img src="public/favicon.svg" alt="Tab logo" width="96" height="96" />

# Tab

**Split expenses, not friendships.**

**[tab.sherrao.tech](https://tab.sherrao.tech)**

A shared expense ledger for trips and events. Add itemized receipts (or scan
a photo of one), tag who got what, and Tab works out who owes whom in as few
transfers as possible.

[![CI](https://github.com/SherRao/Tab/actions/workflows/ci.yml/badge.svg)](https://github.com/SherRao/Tab/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/package-json/v/SherRao/Tab?label=release&color=0e7a54)](CHANGELOG.md)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)

</div>

```text
  TAQUERIA EL SOL                         FRI 21 AUG
  ──────────────────────────────────────────────────
  Tacos al pastor x3 ..................... $13.50
  Agua fresca ............................  $3.00
  Tax ....................................  $1.24
  ──────────────────────────────────────────────────
  TOTAL                                    $17.74
                                       settled ✓
```

## ✨ Features

| | |
| --- | --- |
| 🧾 **Itemized to the line** | Assign each line item to the people who had it, or split a whole receipt. Splits can be equal, by percentage, or by amount, between people or groups. Tax and tip follow what each person had. |
| 📷 **Scan, don't type** | Photograph a paper receipt and Tab fills in the items, tax, tip, and total for you to check. The photo is sent to Microsoft Azure to be read, and Tab never stores it ([privacy](https://tab.sherrao.tech/privacy)). |
| 🔁 **Fewer payments** | Tab nets balances and suggests a short list of transfers to settle up. A tab's owner can turn this off so people only pay back those who paid for them. |
| 💸 **Settle up** | Record payments, and see how the person you owe likes to be paid. A draft tab holds off on payments until its receipts are in. |
| 💱 **Pick a currency** | Each tab has its own currency. Nothing is converted between currencies. |
| 🔗 **Share with a link** | Every tab has a link. Anyone with it can view; making changes takes signing in and being on the tab. |
| 🔔 **Notifications** | Hear in the app or by email when you're invited to a tab, paid, or a tab is ready. |
| ✉️ **Magic-link or Google sign-in** | No passwords. Invite people by email or account for them to accept, or let them claim their name on a tab for the owner to approve. |

## 🚀 Getting started

**Prerequisites:** Node.js 22, [pnpm](https://pnpm.io), and Docker (for the local PostgreSQL database).

```bash
pnpm install
cp .env.example .env   # optional; defaults work for local dev
pnpm dev
```

`pnpm dev` starts PostgreSQL 17 in Docker, applies migrations, and launches
the Next.js dev server. Open <http://localhost:3000> and start a new tab. The
database is stopped again when you exit the dev server.

The script can only start Docker itself on macOS (Docker Desktop). On other
systems, start Docker before running it.

Without `RESEND_API_KEY`, emails aren't sent. They're printed to the dev
server's console, so copy the magic link from there.

<details>
<summary><b>Environment variables</b></summary>

| Variable | Required | Description |
| --- | --- | --- |
| `POSTGRES_URL` | Yes | PostgreSQL connection string (`DATABASE_URL` also works). `scripts/dev.sh` sets it for local Docker. |
| `NEXT_APP_URL` | Production | Public base URL used in emailed links and the Google redirect. |
| `RESEND_API_KEY` | For email | [Resend](https://resend.com) API key for sign-in, invitation, notification, and release emails. |
| `EMAIL_FROM` | Production | Sender address on a domain verified in Resend. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | For Google sign-in | Google OAuth client. The button is hidden unless both are set; see `.env.example`. |
| `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT`, `AZURE_DOCUMENT_INTELLIGENCE_KEY` | For receipt scanning | [Azure Document Intelligence](https://learn.microsoft.com/azure/ai-services/document-intelligence/) resource. Scanning is hidden unless both are set. |
| `RECEIPT_SCAN_DAILY_LIMIT` | No | Scans per person in any 24 hours: a whole number, or `off`. Default 20. |
| `RECEIPT_SCAN_MONTHLY_LIMIT` | No | Scans per calendar month across everyone. Default 500, the free tier's allowance. |
| `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN` | For uploaded profile pictures | A private [Vercel Blob](https://vercel.com/docs/vercel-blob) store. Connecting it to the project sets the first; use the token elsewhere. Uploading is hidden unless one is set. |
| `RELEASE_ANNOUNCE_SECRET` | For release announcements | Shared with GitHub Actions. Set only in Vercel Production; without it the endpoint answers 404. |
| `ADMIN_API_SECRETS` | For the admin panel | Comma-separated secrets for the signed, read-only reports. Set only in Vercel Production; without it the routes answer 404. |
| `CRON_SECRET` | For settling unused tabs | Sent by the daily Vercel cron. 16 or more random letters and numbers, set only in Vercel Production, then redeploy; without it no tab settles itself. |

</details>

## 🛠️ Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the database, run migrations, and start the dev server |
| `pnpm build` / `pnpm start` | Production build and serve (`build` is also the CI type check) |
| `pnpm test` | Run the test suite (Vitest); integration tests need `POSTGRES_URL` |
| `pnpm lint:ox` | Lint with oxlint (run in CI) |
| `pnpm lint:format` | Check formatting with oxfmt (run in CI); fix with `npx oxfmt src/` |
| `pnpm lint` | Lint with ESLint and the Next.js rules |
| `pnpm db:generate` | Generate Drizzle migrations after schema changes |
| `pnpm db:migrate` | Apply migrations to `POSTGRES_URL` |

Contributing (or pointing an agent at the repo)? Read [`AGENTS.md`](AGENTS.md)
for conventions, the commit format, the definition of done, and when to use
OpenSpec.

## 🧱 Stack

- **[Next.js](https://nextjs.org)** (App Router) + **React 19**
- **[Tailwind CSS v4](https://tailwindcss.com)** with a paper-and-ink design system
- **[Drizzle ORM](https://orm.drizzle.team)** on **PostgreSQL** (postgres.js)
- **[Azure Document Intelligence](https://learn.microsoft.com/azure/ai-services/document-intelligence/)** for reading receipt photos
- **[Resend](https://resend.com)** for magic-link email

All money is stored and computed as integer cents, never floats.

## 🗂️ Project layout

```text
src/
├── app/          # App Router pages and API routes
├── components/   # UI, grouped by domain (event, expense, payment, people, ui, …)
├── content/      # All user-visible copy
├── db/           # Drizzle schema and migrations runner
└── lib/          # Ledger math, queries, server actions, receipt scanning
drizzle/          # Generated SQL migrations
openspec/         # Specs for shipped behavior and changes in progress
scripts/          # Local dev and release-note scripts
```

## 📦 Releasing

`live` is production. Don't push to it directly.

1. Merge PRs into `main`. [release-please](https://github.com/googleapis/release-please)
   keeps a release PR open with the next version and changelog.
2. When you're ready to ship, comment `/release-notes` on the release PR. This
   drafts the plain-language release note and sets the `Release note` status.
   Review the note in the PR's diff.
3. Merge the release PR. This tags the release, merges it into `live` (which
   Vercel deploys), and announces it once production is running it.

Version bumps follow [Conventional Commits](https://www.conventionalcommits.org):

| Commit | Bump |
| --- | --- |
| `fix:` | Patch |
| `feat:` | Minor |
| `feat!:` or `BREAKING CHANGE` | Major |

Commitlint enforces the commit types below (see `commitlint.config.mjs`). Add an
optional scope, e.g. `fix(ledger): ...`. Headers are capped at 100 characters.

| Type | Use for | Changelog section |
| --- | --- | --- |
| `feat` | A new feature | Features |
| `fix` | A bug fix | Bug Fixes |
| `perf` | A performance improvement | Performance Improvements |
| `refactor` | A code change that neither fixes a bug nor adds a feature | Code Refactoring |
| `docs` | Documentation only | Documentation |
| `style` | Formatting and whitespace, no behaviour change | Styles |
| `test` | Adding or fixing tests | Tests |
| `build` | Build system or dependency changes | Build System |
| `ci` | CI configuration and workflows | Continuous Integration |
| `chore` | Maintenance that doesn't fit the types above | Miscellaneous Chores |
