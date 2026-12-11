import Link from "next/link";
import { redirect } from "next/navigation";
import { getOwnedEvents, getParticipatingEvents } from "@/lib/queries";
import { getSessionUser } from "@/lib/auth";
import { formatEventDates } from "@/lib/event-dates";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import AppFrame from "@/components/layout/app-frame";
import type { Metadata } from "next";
import { meta } from "@/content/en/meta";
import { tabs } from "@/content/en/tabs";

export const metadata: Metadata = meta.tabs;

function EventList({
  events,
}: {
  events: {
    id: number;
    name: string;
    shareToken: string;
    createdAt: Date;
    startsOn: string | null;
    endsOn: string | null;
  }[];
}) {
  return (
    <ul className="divide-y divide-dashed divide-foreground/10">
      {events.map((event) => (
        <li key={event.id}>
          <Link
            href={`/e/${event.shareToken}`}
            className="group flex items-baseline justify-between gap-3 py-3.5"
          >
            <span className="truncate font-medium transition-colors group-hover:text-accent-strong">
              {event.name}
            </span>
            <span className="label-mono shrink-0 text-stone-500">
              {formatEventDates(event, { withYear: false }) ??
                event.createdAt.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}
              <span
                aria-hidden="true"
                className="ml-3 inline-block transition-transform group-hover:translate-x-0.5"
              >
                →
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function TabsPage() {
  const viewer = await getSessionUser();
  if (!viewer) redirect("/signin?next=%2Ftabs");

  const [owned, participating] = await Promise.all([
    getOwnedEvents(viewer.id),
    getParticipatingEvents(viewer.id),
  ]);
  const ownedIds = new Set(owned.map((e) => e.id));
  const shared = participating.filter((e) => !ownedIds.has(e.id));

  return (
    <AppFrame className="pb-20">
      <h1 className="display text-5xl sm:text-6xl">{tabs.heading}</h1>

      <section className="mt-12">
        <SectionHeading>{tabs.owned.heading}</SectionHeading>
        {owned.length === 0 ? (
          <EmptyState
            message={tabs.owned.empty}
            action={{ href: "/create", label: tabs.owned.startFirst }}
          />
        ) : (
          // Starting another tab is the header's "New tab" button.
          <EventList events={owned} />
        )}
      </section>

      {shared.length > 0 && (
        <section className="mt-12">
          <SectionHeading>{tabs.shared.heading}</SectionHeading>
          <EventList events={shared} />
        </section>
      )}
    </AppFrame>
  );
}
