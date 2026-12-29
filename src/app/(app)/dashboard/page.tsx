import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";
import { buildDashboard } from "@/lib/dashboard";
import { dashboardPath, parseDashboardView } from "@/lib/dashboard-filter";
import { getDashboardTabs } from "@/lib/queries";
import { DashboardContent } from "@/components/dashboard/dashboard-content";
import AppFrame from "@/components/layout/app-frame";
import { EmptyState } from "@/components/ui/empty-state";
import { dashboard as copy } from "@/content/en/dashboard";
import { meta } from "@/content/en/meta";

export const metadata: Metadata = meta.dashboard;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const view = parseDashboardView(await searchParams);
  const viewer = await requireSession(dashboardPath(view));
  const tabs = await getDashboardTabs(viewer.id);
  const dashboard = buildDashboard({
    tabs,
    viewerUserId: viewer.id,
    defaultCurrency: viewer.currency,
    filter: view.filter,
  });

  return (
    <AppFrame className="pb-20">
      <h1 className="display text-5xl sm:text-6xl">{copy.heading}</h1>
      <p className="mt-3 text-stone-500">{copy.intro}</p>
      {tabs.length === 0 ? (
        <EmptyState
          message={copy.empty.message}
          action={{ href: "/create", label: copy.empty.startTab }}
        />
      ) : (
        <DashboardContent dashboard={dashboard} view={view} />
      )}
    </AppFrame>
  );
}
