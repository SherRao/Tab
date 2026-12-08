import Link from "next/link";
import { redirect } from "next/navigation";
import { getOwnedEvents, getParticipatingEvents } from "@/lib/queries";
import { getSessionUser } from "@/lib/auth";
import { formatEventDates } from "@/lib/event-dates";
import { SectionHeading } from "@/components/ui/section-heading";
import AppFrame from "@/components/layout/app-frame";
import type { Metadata } from "next";
import { meta } from "@/content/en/meta";
import { common } from "@/content/en/common";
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
            className="group flex items-baseline justify-between gap-3 py-3.5 transition"
          >
            <span className="truncate font-medium group-hover:text-accent-strong">
              {event.name}
            </span>
            <span className="label-mono shrink-0 text-stone-400">
              {formatEventDates(event, { withYear: false }) ??
                event.createdAt.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}
              <span className="ml-3 inline-block transition group-hover:translate-x-0.5">→</span>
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
    <AppFrame>
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 pt-8 pb-20">
        <h1 className="display text-5xl sm:text-6xl">{tabs.heading}</h1>

        <section className="mt-12">
          <SectionHeading>{tabs.owned.heading}</SectionHeading>
          {owned.length === 0 ? (
            <div className="mt-4 border border-dashed border-foreground/25 p-10 text-center">
              <p className="font-medium text-stone-500">{tabs.owned.empty}</p>
              <Link
                href="/create"
                className="label-mono mt-2 inline-block text-accent-strong hover:underline"
              >
                {tabs.owned.startFirst}
              </Link>
            </div>
          ) : (
            <>
              <EventList events={owned} />
              <Link
                href="/create"
                className="label-mono mt-4 inline-block text-accent-strong hover:underline"
              >
                {common.nav.startNewTab}
              </Link>
            </>
          )}
        </section>

        {shared.length > 0 && (
          <section className="mt-12">
            <SectionHeading>{tabs.shared.heading}</SectionHeading>
            <EventList events={shared} />
          </section>
        )}
      </main>
    </AppFrame>
  );
}
