/**
 * The admin API's answers (see src/lib/admin-api.ts): the manifest and the
 * read-only reports. Pure: counts in, contract shapes out. Labels come from
 * content/en/admin.ts.
 */
import {
  CONTRACT_VERSION,
  type Manifest,
  type ReportColumn,
  type ReportPage,
  type ReportStat,
} from "@sherrao/admin-contract";
import { admin } from "@/content/en/admin";
import { fill } from "@/content/format";
import { formatCents } from "./format";
import type { AdminAccountsPage, AdminOverviewCounts, AdminTabsPage } from "./queries";
import { formatTimestampDay, SERVER_TIME_ZONE } from "./timestamps";

export const REPORT_KEYS = ["overview", "accounts", "tabs"] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];

export function isReportKey(key: string): key is ReportKey {
  return (REPORT_KEYS as readonly string[]).includes(key);
}

/** Tab declares three reports and nothing to edit: no sections, flags, or uploads. */
export function adminManifest(origin: string): Manifest {
  return {
    contract: CONTRACT_VERSION,
    project: { name: admin.manifest.name, origin },
    sections: [],
    uploads: {},
    flags: [],
    saving: { enabled: false, reason: admin.manifest.savingDisabled },
    uploadMode: "off",
    reports: REPORT_KEYS.map((key) => ({
      key,
      title: admin[key].title,
      description: admin[key].description,
    })),
  };
}

const numberFormat = new Intl.NumberFormat("en-US");
const n = (value: number) => numberFormat.format(value);

/** The overview's inputs: the database counts plus this month's receipt scans. */
export type OverviewInput = AdminOverviewCounts & { scans: { used: number; limit: number } };

const newHint = ({ week, month }: { week: number; month: number }) =>
  fill(admin.overview.newHint, { week: n(week), month: n(month) });

/**
 * Figures only, no table: counts with thousands separators, and no names, money,
 * or URLs. The accounts and tabs figures name their report, which the panel
 * opens from them.
 */
export function overviewReport(counts: OverviewInput): ReportPage {
  const copy = admin.overview;
  const { linked, invited, guest } = counts.people;
  const stats: ReportStat[] = [
    {
      label: copy.accounts,
      value: n(counts.accounts.total),
      hint: newHint(counts.accounts),
      report: "accounts" satisfies ReportKey,
    },
    { label: copy.active.label, value: n(counts.activeAccounts), hint: copy.active.hint },
    { label: copy.google, value: n(counts.googleConnections) },
    {
      label: copy.tabs,
      value: n(counts.tabs.total),
      hint: newHint(counts.tabs),
      report: "tabs" satisfies ReportKey,
    },
    {
      label: copy.people.label,
      value: n(linked + invited + guest),
      hint: fill(copy.people.hint, { linked: n(linked), invited: n(invited), guest: n(guest) }),
    },
    { label: copy.receipts, value: n(counts.receipts) },
    { label: copy.payments, value: n(counts.payments) },
    {
      label: copy.scans.label,
      value: fill(copy.scans.value, { used: n(counts.scans.used), limit: n(counts.scans.limit) }),
      hint: copy.scans.hint,
    },
  ];
  return { stats, table: null };
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * A paged report's `limit` (1–100, default 20) and `offset` (default 0), or
 * null when either is present but not a whole number in range, so a malformed
 * request is refused rather than silently clamped.
 */
export function parsePaging(params: URLSearchParams): { limit: number; offset: number } | null {
  const whole = (value: string | null, fallback: number) =>
    value === null ? fallback : /^\d+$/.test(value) ? Number(value) : NaN;
  const limit = whole(params.get("limit"), DEFAULT_LIMIT);
  const offset = whole(params.get("offset"), 0);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) return null;
  if (!Number.isSafeInteger(offset)) return null;
  return { limit, offset };
}

/**
 * The account count and one page of accounts. The only report that answers
 * emails, and only accounts' own.
 */
export function accountsReport(page: AdminAccountsPage): ReportPage {
  const copy = admin.accounts;
  const yesNo = (value: boolean) => (value ? copy.yes : copy.no);
  const columns: ReportColumn[] = [
    { label: copy.columns.displayName },
    { label: copy.columns.username },
    { label: copy.columns.email },
    { label: copy.columns.joined },
    { label: copy.columns.active },
    { label: copy.columns.google },
    { label: copy.columns.tabs, align: "end" },
  ];
  const rows = page.rows.map((account) => [
    account.displayName,
    account.username,
    account.email,
    formatTimestampDay(account.createdAt, SERVER_TIME_ZONE),
    yesNo(account.active),
    yesNo(account.google),
    n(account.tabs),
  ]);
  return {
    stats: [{ label: copy.count, value: n(page.total) }],
    table: { columns, rows, hasMore: page.hasMore },
  };
}

/**
 * The tab count and one page of tabs: name linking to its event page on
 * `origin`, created day (UTC), owner's username (blank if gone), people,
 * receipts, and receipts total in the tab's own currency.
 */
export function tabsReport(page: AdminTabsPage, origin: string): ReportPage {
  const copy = admin.tabs.columns;
  const columns: ReportColumn[] = [
    { label: copy.name },
    { label: copy.created },
    { label: copy.owner },
    { label: copy.people, align: "end" },
    { label: copy.receipts, align: "end" },
    { label: copy.total, align: "end" },
  ];
  const rows = page.rows.map((tab) => [
    { text: tab.name, href: `${origin}/e/${tab.shareToken}` },
    formatTimestampDay(tab.createdAt, SERVER_TIME_ZONE),
    tab.ownerUsername ?? "",
    n(tab.people),
    n(tab.receipts),
    formatCents(tab.totalCents, tab.currency),
  ]);
  return {
    stats: [{ label: admin.tabs.count, value: n(page.total) }],
    table: { columns, rows, hasMore: page.hasMore },
  };
}
