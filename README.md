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
| 📷 **Scan, don't type** | Photograph a paper receipt and Tab reads it on your device with Tesseract.js. The image never leaves your phone. |
| 🔁 **Fewest payments possible** | The ledger nets every balance and suggests the minimum set of transfers to settle up. |
| 🔗 **Share with a link** | Every tab gets a shareable link. Anyone with it can view and add receipts. |
| ✉️ **Magic-link sign-in** | No passwords. Signing in links you to your participant so you can record payments. |

## 🚀 Getting started

**Prerequisites:** Node.js, npm, and Docker (for the local PostgreSQL database).

```bash
npm install
cp .env.example .env   # optional; defaults work for local dev
npm run dev
```

`npm run dev` starts PostgreSQL 17 in Docker, applies migrations, and launches
the Next.js dev server. Open <http://localhost:3000> and start a new tab. The
database is stopped again when you exit the dev server.

<details>
<summary><b>Environment variables</b></summary>

| Variable | Required | Description |
| --- | --- | --- |
| `POSTGRES_URL` | Yes | PostgreSQL connection string. `scripts/dev.sh` sets it for local Docker. |
| `NEXT_APP_URL` | Production | Public base URL used in emailed links. |
| `RESEND_API_KEY` | For email | [Resend](https://resend.com) API key for magic-link emails. |
| `EMAIL_FROM` | Production | Sender address on a domain verified in Resend. |

</details>

## 🛠️ Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the database, run migrations, and start the dev server |
| `npm run build` / `npm start` | Production build and serve |
| `npm test` | Run the test suite (Vitest) |
| `npm run lint` | Lint with ESLint |
| `npm run db:generate` | Generate Drizzle migrations after schema changes |
| `npm run db:migrate` | Apply migrations to `POSTGRES_URL` |

## 🧱 Stack

- **[Next.js](https://nextjs.org)** (App Router) + **React 19**
- **[Tailwind CSS v4](https://tailwindcss.com)** with a paper-and-ink design system
- **[Drizzle ORM](https://orm.drizzle.team)** on **PostgreSQL** (postgres.js)
- **[Tesseract.js](https://tesseract.projectnaptha.com)** for on-device receipt OCR
- **[Resend](https://resend.com)** for magic-link email

All money is stored and computed as integer cents, never floats.

## 🗂️ Project layout

```text
src/
├── app/          # App Router pages: landing, /e/[token] dashboard, expense editor
├── components/   # UI, grouped by domain (event, expense, payment, people, ui, …)
├── db/           # Drizzle schema and migrations runner
└── lib/          # Ledger math, queries, server actions, receipt parsing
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
