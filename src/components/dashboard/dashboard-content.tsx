import type { Dashboard } from "@/lib/dashboard";
import type { DashboardView } from "@/lib/dashboard-filter";
import { FilterControls } from "@/components/dashboard/filter-controls";
import { MonthlySpending } from "@/components/dashboard/monthly-spending";
import { NetPosition } from "@/components/dashboard/net-position";
import { TabSpending } from "@/components/dashboard/tab-spending";

/** Everything below the heading, for a viewer who is on at least one tab. */
export function DashboardContent({
  dashboard,
  view,
}: {
  dashboard: Dashboard;
  view: DashboardView;
}) {
  const { net, sections } = dashboard;
  return (
    <>
      <NetPosition positions={net} />
      <FilterControls {...view} />
      {sections && (
        <>
          <MonthlySpending spending={sections.spending} view={view} />
          <TabSpending spending={sections.spending} />
        </>
      )}
    </>
  );
}
