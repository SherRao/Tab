import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { eventHasMoney, getEventByToken } from "@/lib/queries";
import { requireSession } from "@/lib/auth";
import { eventErrorPath } from "@/lib/event-errors";
import AppFrame from "@/components/layout/app-frame";
import { EventSettingsForm } from "@/components/event/event-settings-form";
import DeleteTabButton from "@/components/event/delete-tab-button";
import { ErrorNote } from "@/components/ui/error-note";
import { SectionCard } from "@/components/ui/section-card";
import { fill } from "@/content/format";
import { meta } from "@/content/en/meta";
import { eventPageMetadata } from "@/lib/event-metadata";
import { event as eventCopy } from "@/content/en/event";

const copy = eventCopy.settings;

export function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  return eventPageMetadata(params, meta.event.settings, meta.event.missing);
}

export default async function EventSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ token }, { error }] = await Promise.all([params, searchParams]);
  const detail = await getEventByToken(token);
  if (!detail) notFound();

  const viewer = await requireSession(`/e/${token}/settings`);
  const { event } = detail;
  if (event.ownerId !== viewer.id) {
    redirect(eventErrorPath(token, "settings", "only_owner_can_change_settings"));
  }

  const hasMoney = await eventHasMoney(event.id);

  const errorMessage =
    error && Object.hasOwn(copy.errors, error)
      ? copy.errors[error as keyof typeof copy.errors]
      : undefined;

  return (
    <AppFrame width="max-w-xl" className="pb-16">
      <Link
        href={`/e/${token}`}
        className="label-mono text-stone-500 transition-colors hover:text-foreground"
      >
        {fill(copy.back, { eventName: event.name })}
      </Link>
      <h1 className="display mt-3 text-4xl sm:text-5xl">{copy.heading}</h1>

      {errorMessage && (
        <ErrorNote variant="form" className="mt-6">
          {errorMessage}
        </ErrorNote>
      )}

      <EventSettingsForm
        // Remount after a save so the form shows the stored values.
        key={`${event.name}|${event.startsOn}|${event.endsOn}|${event.simplifyDebts}|${event.currency}`}
        token={token}
        eventName={event.name}
        startsOn={event.startsOn}
        endsOn={event.endsOn}
        simplifyDebts={event.simplifyDebts}
        currency={event.currency}
        hasMoney={hasMoney}
        ownerName={viewer.displayName}
      />

      <SectionCard heading={copy.danger.heading}>
        <DeleteTabButton token={token} eventName={event.name} />
      </SectionCard>
    </AppFrame>
  );
}
