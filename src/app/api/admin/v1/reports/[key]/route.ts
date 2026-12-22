import { badRequest, json, notFound, signed } from "@/lib/admin-api";
import { isReportKey, overviewReport, parsePaging, tabsReport } from "@/lib/admin-reports";
import { appBaseUrl } from "@/lib/auth";
import { getAdminOverviewCounts, getAdminTabsPage } from "@/lib/queries";
import { monthlyScanUsage } from "@/lib/scan-limits";

/** One of the reports the manifest declares, read at request time. Anything else is 404. */
export const GET = signed<{ key: string }>(async ({ request, params }) => {
  const { key } = params;
  if (!isReportKey(key)) return notFound();

  if (key === "overview") {
    const now = new Date();
    const [counts, scans] = await Promise.all([getAdminOverviewCounts(now), monthlyScanUsage(now)]);
    return json(overviewReport({ ...counts, scans }));
  }

  const paging = parsePaging(new URL(request.url).searchParams);
  if (!paging) return badRequest();
  return json(tabsReport(await getAdminTabsPage(paging), appBaseUrl()));
});
