import { getEventByToken, getGroupsForEvent } from "@/lib/queries";
import { requireSession } from "@/lib/auth";
import { receiptScanEnabled } from "@/lib/azure-receipt";
import { canEditEvent } from "@/lib/event-access";
import { notFound, redirect } from "next/navigation";
import NewExpenseFlow from "@/components/expense/new-expense-flow";
import AppFrame from "@/components/layout/app-frame";
import { BackLink } from "@/components/ui/back-link";
import type { EditorParticipant } from "@/components/expense/expense-editor";
import { meta } from "@/content/en/meta";
import { eventPageMetadata } from "@/lib/event-metadata";
import { fill } from "@/content/format";
import { expense as copy } from "@/content/en/expense";

/** Seconds. Also covers this page's actions: a scan waits up to 30 for Azure. */
export const maxDuration = 60;

export const generateMetadata = eventPageMetadata(meta.event.newExpense, meta.event);

export default async function NewExpensePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const detail = await getEventByToken(token);
  if (!detail) notFound();
  // Saving needs a session, so send signed-out visitors to sign in and back.
  const viewer = await requireSession(`/e/${token}/expenses/new`);
  // The event page says why someone who isn't on the tab can't make changes.
  if (!canEditEvent(viewer.id, detail)) redirect(`/e/${token}`);

  const editorParticipants: EditorParticipant[] = detail.participants.map((p) => ({
    id: p.id,
    // A linked account's current display name, as on the tab dashboard.
    name: p.userDisplayName ?? p.name,
  }));
  // The person adding a receipt is usually the one who paid; default to them when
  // they're a participant here, and leave the payer unset otherwise.
  const viewerParticipantId = detail.participants.find((p) => p.userId === viewer.id)?.id;
  const groups = await getGroupsForEvent(detail.event.id);

  return (
    <AppFrame width="max-w-xl" className="pb-16">
      <BackLink href={`/e/${token}`}>
        {fill(copy.page.back, { eventName: detail.event.name })}
      </BackLink>
      <h1 className="display mt-3 text-4xl sm:text-5xl">{copy.page.newHeading}</h1>
      <div className="mt-8 pb-4">
        <NewExpenseFlow
          token={token}
          participants={editorParticipants}
          defaultPayerId={viewerParticipantId}
          groups={groups}
          eventName={detail.event.name}
          currency={detail.event.currency}
          scanEnabled={receiptScanEnabled()}
        />
      </div>
    </AppFrame>
  );
}
