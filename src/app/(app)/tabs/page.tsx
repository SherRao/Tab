import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getOwnedEvents,
  getParticipatingEvents,
  getPendingInvitations,
  getTabSummaries,
} from "@/lib/queries";
import { getSessionUser } from "@/lib/auth";
import { signInPath } from "@/lib/sign-in-path";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import AppFrame from "@/components/layout/app-frame";
import { InvitationList } from "@/components/tabs/invitation-list";
import { TabList } from "@/components/tabs/tab-list";
import type { Metadata } from "next";
import { meta } from "@/content/en/meta";
import { tabs } from "@/content/en/tabs";

export const metadata: Metadata = meta.tabs;

export default async function TabsPage() {
  const viewer = await getSessionUser();
  if (!viewer) redirect(signInPath("/tabs"));

  const [owned, participating, invitations] = await Promise.all([
    getOwnedEvents(viewer.id),
    getParticipatingEvents(viewer.id),
    getPendingInvitations(viewer),
  ]);
  const ownedIds = new Set(owned.map((e) => e.id));
  const shared = participating.filter((e) => !ownedIds.has(e.id));
  // One batched load for both lists, so the query count doesn't grow with tabs.
  const summaries = await getTabSummaries(
    [...new Set([...owned, ...shared].map((e) => e.id))],
    viewer.id,
  );

  return (
    <AppFrame className="pb-20">
      <h1 className="display text-5xl sm:text-6xl">{tabs.heading}</h1>
      <Link
        href="/dashboard"
        className="label-mono mt-4 inline-block text-accent-strong underline-offset-4 hover:underline"
      >
        {tabs.dashboard}
      </Link>

      <InvitationList invitations={invitations} />

      <section className="mt-12">
        <SectionHeading>{tabs.owned.heading}</SectionHeading>
        {owned.length === 0 ? (
          <EmptyState
            message={tabs.owned.empty}
            action={{ href: "/create", label: tabs.owned.startFirst }}
          />
        ) : (
          // Starting another tab is the header's "New tab" button.
          <TabList events={owned} summaries={summaries} />
        )}
      </section>

      {shared.length > 0 && (
        <section className="mt-12">
          <SectionHeading>{tabs.shared.heading}</SectionHeading>
          <TabList events={shared} summaries={summaries} />
        </section>
      )}
    </AppFrame>
  );
}
