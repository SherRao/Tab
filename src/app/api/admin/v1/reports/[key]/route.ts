import { admin } from "@/content/en/admin";
import { fill } from "@/content/format";
import { json, refuse, signed } from "@/lib/admin-api";
import {
  accountsReport,
  isReportKey,
  overviewReport,
  parsePaging,
  tabsReport,
} from "@/lib/admin-reports";
import { appBaseUrl } from "@/lib/auth";
import { getAdminAccountsPage, getAdminOverviewCounts, getAdminTabsPage } from "@/lib/queries";
import { monthlyScanUsage } from "@/lib/scan-limits";

/** One of the reports the manifest declares, read at request time. Anything else is 404. */
export const GET = signed<{ key: string }>(async ({ request, params }) => {
  const { key } = params;
  if (!isReportKey(key)) return refuse(404, fill(admin.refusals.unknownReport, { key }));

  if (key === "overview") {
    const now = new Date();
    const [counts, scans] = await Promise.all([getAdminOverviewCounts(now), monthlyScanUsage(now)]);
    return json(overviewReport({ ...counts, scans }));
  }

  const paging = parsePaging(new URL(request.url).searchParams);
  if (!paging) return refuse(400, admin.refusals.badPaging);
  if (key === "accounts") return json(accountsReport(await getAdminAccountsPage(paging)));
  return json(tabsReport(await getAdminTabsPage(paging), appBaseUrl()));
});
