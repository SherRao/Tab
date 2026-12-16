<div align="center">

<img src="public/favicon.svg" alt="Tab logo" width="96" height="96" />

# Tab

**Split expenses, not friendships.**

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
| 🧾 **Itemized to the line** | Assign each line item to the people who actually had it. Tax and tip split proportionally. |
| 📷 **Scan, don't type** | Photograph a paper receipt and Tab fills in the items, tax, tip, and total for you to check. Azure reads the photo, and Tab never stores it. |
| 🔁 **Fewest payments possible** | The ledger nets every balance and suggests the minimum set of transfers to settle up. |
| 🔗 **Share with a link** | Every tab gets a shareable link. Anyone with it can view, and people on the tab can add receipts. |
| ✉️ **Magic-link or Google sign-in** | No passwords. Signing in links you to your participant so you can record payments. |

## 🚀 Getting started

**Prerequisites:** Node.js, [pnpm](https://pnpm.io), and Docker (for the local PostgreSQL database).

```bash
pnpm install
cp .env.example .env   # optional; defaults work for local dev
pnpm dev
```

`pnpm dev` starts PostgreSQL 17 in Docker, applies migrations, and launches
the Next.js dev server. Open <http://localhost:3000> and start a new tab. The
database is stopped again when you exit the dev server.

Without `RESEND_API_KEY`, sign-in emails aren't sent. They're printed to the
dev server's console, so copy the magic link from there.

<details>
<summary><b>Environment variables</b></summary>

| Variable | Required | Description |
| --- | --- | --- |
| `POSTGRES_URL` | Yes | PostgreSQL connection string. `scripts/dev.sh` sets it for local Docker. |
| `NEXT_APP_URL` | Production | Public base URL used in emailed links and the Google redirect. |
| `RESEND_API_KEY` | For email | [Resend](https://resend.com) API key for magic-link emails. |
| `EMAIL_FROM` | Production | Sender address on a domain verified in Resend. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | For Google sign-in | Google OAuth client. The button is hidden unless both are set; see `.env.example`. |
| `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT`, `AZURE_DOCUMENT_INTELLIGENCE_KEY` | For receipt scanning | [Azure Document Intelligence](https://learn.microsoft.com/azure/ai-services/document-intelligence/) resource. Scanning is hidden unless both are set. |
| `RECEIPT_SCAN_DAILY_LIMIT` | No | Scans per person in any 24 hours: a whole number, or `off`. Default 20. |
| `RECEIPT_SCAN_MONTHLY_LIMIT` | No | Scans per calendar month across everyone. Default 500, the free tier's allowance. |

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
├── app/          # App Router pages: landing, /e/[token] dashboard, expense editor
├── components/   # UI, grouped by domain (event, expense, payment, people, ui, …)
├── db/           # Drizzle schema and migrations runner
└── lib/          # Ledger math, queries, server actions, receipt scanning
```

## 📦 Releasing

`live` is production. Don't push to it directly.

1. Merge PRs into `main`. [release-please](https://github.com/googleapis/release-please)
   keeps a release PR open with the next version and changelog.
2. When you're ready to ship, merge the release PR. This tags the release and
   merges it into `live`.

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
