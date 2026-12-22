/**
 * The admin API's answers (see src/lib/admin-api.ts): the manifest and the
 * read-only reports. Pure: counts in, contract shapes out. Labels come from
 * content/en/admin.ts.
 */
import { admin } from "@/content/en/admin";
import { fill } from "@/content/format";
import {
  CONTRACT_VERSION,
  type Manifest,
  type ReportPage,
  type ReportStat,
} from "./admin-contract";
import type { AdminOverviewCounts } from "./queries";

export const REPORT_KEYS = ["overview", "tabs"] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];

export function isReportKey(key: string): key is ReportKey {
  return (REPORT_KEYS as readonly string[]).includes(key);
}

/** Tab declares two reports and nothing to edit: no sections, flags, or uploads. */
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

/** Figures only, no table: counts with thousands separators, and no names, money, or links. */
export function overviewReport(counts: OverviewInput): ReportPage {
  const copy = admin.overview;
  const { linked, invited, guest } = counts.people;
  const stats: ReportStat[] = [
    { label: copy.accounts, value: n(counts.accounts.total), hint: newHint(counts.accounts) },
    { label: copy.active.label, value: n(counts.activeAccounts), hint: copy.active.hint },
    { label: copy.google, value: n(counts.googleConnections) },
    { label: copy.tabs, value: n(counts.tabs.total), hint: newHint(counts.tabs) },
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
