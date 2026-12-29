import type { Dashboard } from "@/lib/dashboard";
import type { DashboardView } from "@/lib/dashboard-filter";
import { FilterControls } from "@/components/dashboard/filter-controls";
import { NetPosition } from "@/components/dashboard/net-position";

/** Everything below the heading, for a viewer who is on at least one tab. */
export function DashboardContent({
  dashboard,
  view,
}: {
  dashboard: Dashboard;
  view: DashboardView;
}) {
  return (
    <>
      <NetPosition positions={dashboard.net} />
      <FilterControls {...view} />
    </>
  );
}
