import { notFound, redirect } from "next/navigation";
import { eventHasMoney, getEventByToken, getTabStanding } from "@/lib/queries";
import { requireSession } from "@/lib/auth";
import { eventErrorPath } from "@/lib/event-errors";
import AppFrame from "@/components/layout/app-frame";
import { BackLink } from "@/components/ui/back-link";
import { EventSettingsForm } from "@/components/event/event-settings-form";
import DeleteTabButton from "@/components/event/delete-tab-button";
import { ErrorNote } from "@/components/ui/error-note";
import { Notice } from "@/components/ui/notice";
import { SectionCard } from "@/components/ui/section-card";
import { fill, ownValue } from "@/content/format";
import { meta } from "@/content/en/meta";
import { eventPageMetadata } from "@/lib/event-metadata";
import { transferCandidates } from "@/lib/ownership";
import { event as eventCopy } from "@/content/en/event";

const copy = eventCopy.settings;

export const generateMetadata = eventPageMetadata(meta.event.settings, meta.event);

export default async function EventSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string; regenerated?: string }>;
}) {
  const [{ token }, { error, regenerated }] = await Promise.all([params, searchParams]);
  const detail = await getEventByToken(token);
  if (!detail) notFound();

  const viewer = await requireSession(`/e/${token}/settings`);
  const { event } = detail;
  if (event.ownerId !== viewer.id) {
    redirect(eventErrorPath(token, "settings", "only_owner_can_change_settings"));
  }

  const [hasMoney, { hasUnpaid }] = await Promise.all([
    eventHasMoney(event.id),
    getTabStanding(event.id),
  ]);

  const errorMessage = ownValue(copy.errors, error);

  return (
    <AppFrame width="max-w-xl" className="pb-16">
      <BackLink href={`/e/${token}`}>{fill(copy.back, { eventName: event.name })}</BackLink>
      <h1 className="display mt-3 text-4xl sm:text-5xl">{copy.heading}</h1>

      {errorMessage && (
        <ErrorNote variant="form" className="mt-6">
          {errorMessage}
        </ErrorNote>
      )}
      {regenerated === "1" && (
        <Notice tone="success" role="status" className="mt-6">
          {copy.sharing.regenerated}
        </Notice>
      )}

      <EventSettingsForm
        // Remount after a save so the form shows the stored values.
        key={`${event.name}|${event.description}|${event.startsOn}|${event.endsOn}|${event.simplifyDebts}|${event.currency}|${event.settled}`}
        token={token}
        eventName={event.name}
        description={event.description}
        startsOn={event.startsOn}
        endsOn={event.endsOn}
        simplifyDebts={event.simplifyDebts}
        currency={event.currency}
        hasMoney={hasMoney}
        settled={event.settled}
        hasUnpaid={hasUnpaid}
        ownerName={viewer.displayName}
        ownerCandidates={transferCandidates(detail.participants, event.ownerId).map((p) => ({
          id: p.id,
          name: p.name,
        }))}
      />

      <SectionCard heading={copy.danger.heading}>
        <DeleteTabButton token={token} eventName={event.name} />
      </SectionCard>
    </AppFrame>
  );
}
