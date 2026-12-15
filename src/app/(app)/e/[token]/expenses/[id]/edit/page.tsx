import { getEventByToken, getExpenses, getGroupsForEvent } from "@/lib/queries";
import { toFixedMoney } from "@/lib/format";
import { requireSession } from "@/lib/auth";
import { canEditEvent } from "@/lib/event-access";
import { notFound, redirect } from "next/navigation";
import ExpenseEditor from "@/components/expense/expense-editor";
import AppFrame from "@/components/layout/app-frame";
import Link from "next/link";
import { meta } from "@/content/en/meta";
import { eventPageMetadata } from "@/lib/event-metadata";
import { fill } from "@/content/format";
import { expense as copy } from "@/content/en/expense";
import { hydrateTotalShares, hydrateSelectedGroupIds } from "@/lib/expense-hydrate";

export const generateMetadata = eventPageMetadata(meta.event.editExpense, meta.event);

export default async function EditExpensePage({
  params,
}: {
  params: Promise<{ token: string; id: string }>;
}) {
  const { token, id } = await params;
  const detail = await getEventByToken(token);
  if (!detail) notFound();
  // Saving needs a session, so send signed-out visitors to sign in and back.
  const viewer = await requireSession(`/e/${token}/expenses/${id}/edit`);
  // The event page says why someone who isn't on the tab can't make changes.
  if (!canEditEvent(viewer.id, detail)) redirect(`/e/${token}`);
  const rows = await getExpenses(detail.event.id);
  const row = rows.find((r) => r.expense.id === Number(id));
  if (!row) notFound();
  const { expense, items, shares } = row;
  const groups = await getGroupsForEvent(detail.event.id);

  // Reconstruct the editor's whole-expense split, weights and groups included.
  const editorShares = hydrateTotalShares(shares);
  const selectedParticipantIds = editorShares.map((s) => s.participantId);
  const selectedGroupIds = hydrateSelectedGroupIds(shares);

  return (
    <AppFrame width="max-w-xl" className="pb-16">
      <Link
        href={`/e/${token}`}
        className="label-mono text-stone-500 transition-colors hover:text-foreground"
      >
        {fill(copy.page.back, { eventName: detail.event.name })}
      </Link>
      <h1 className="display mt-3 text-4xl sm:text-5xl">{copy.page.editHeading}</h1>
      <div className="mt-8 pb-4">
        <ExpenseEditor
          token={token}
          participants={detail.participants.map((p) => ({
            id: p.id,
            // A linked account's current display name, as on the tab dashboard.
            name: p.userDisplayName ?? p.name,
          }))}
          groups={groups}
          eventName={detail.event.name}
          currency={detail.event.currency}
          expenseId={expense.id}
          initial={{
            description: expense.description ?? "",
            payerId: expense.payerId,
            items: items.map((i) => ({
              name: i.item.name,
              amount: toFixedMoney(i.item.amountCents, detail.event.currency),
              participantIds: i.participantIds,
              groupIds: i.groupIds,
              quantity: i.item.quantity > 0 ? String(i.item.quantity) : "",
              participantQuantities: i.participantQuantities,
            })),
            tax: toFixedMoney(expense.taxCents, detail.event.currency),
            tip: toFixedMoney(expense.tipCents, detail.event.currency),
            total: toFixedMoney(expense.totalCents, detail.event.currency),
            occurredOn: expense.occurredOn ?? "",
            // Postgres returns `HH:MM:SS`; the editor works in `HH:MM`.
            occurredTime: expense.occurredTime?.slice(0, 5) ?? "",
            splitMode: expense.splitMode as "itemized" | "even",
            selectedParticipantIds,
            selectedGroupIds,
            shares: editorShares,
          }}
        />
      </div>
    </AppFrame>
  );
}
