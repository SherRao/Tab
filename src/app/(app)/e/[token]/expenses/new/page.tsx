import { getEventByToken, getGroupsForEvent } from "@/lib/queries";
import { requireSession } from "@/lib/auth";
import { notFound } from "next/navigation";
import NewExpenseFlow from "@/components/expense/new-expense-flow";
import AppFrame from "@/components/layout/app-frame";
import type { EditorParticipant } from "@/components/expense/expense-editor";
import Link from "next/link";
import type { Metadata } from "next";
import { meta } from "@/content/en/meta";
import { eventPageMetadata } from "@/lib/event-metadata";
import { fill } from "@/content/format";
import { expense as copy } from "@/content/en/expense";

export function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  return eventPageMetadata(params, meta.event.newExpense, meta.event.missing);
}

export default async function NewExpensePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const detail = await getEventByToken(token);
  if (!detail) notFound();
  // Saving needs a session, so send signed-out visitors to sign in and back.
  await requireSession(`/e/${token}/expenses/new`);

  const editorParticipants: EditorParticipant[] = detail.participants.map((p) => ({
    id: p.id,
    // A linked account's current display name, as on the tab dashboard.
    name: p.userDisplayName ?? p.name,
  }));
  const groups = await getGroupsForEvent(detail.event.id);

  return (
    <AppFrame width="max-w-xl" className="pb-16">
      <Link
        href={`/e/${token}`}
        className="label-mono text-stone-500 transition-colors hover:text-foreground"
      >
        {fill(copy.page.back, { eventName: detail.event.name })}
      </Link>
      <h1 className="display mt-3 text-4xl sm:text-5xl">{copy.page.newHeading}</h1>
      <div className="mt-8 pb-4">
        <NewExpenseFlow
          token={token}
          participants={editorParticipants}
          groups={groups}
          eventName={detail.event.name}
          currency={detail.event.currency}
          editorInitial={{
            description: "",
            payerId: undefined,
            items: [],
            tax: "",
            tip: "",
            total: "",
            splitMode: "itemized",
            selectedParticipantIds: editorParticipants.map((p) => p.id),
          }}
        />
      </div>
    </AppFrame>
  );
}
