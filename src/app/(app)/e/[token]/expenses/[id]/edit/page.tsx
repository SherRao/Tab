import { getEventByToken, getExpenses, getGroupsForEvent } from "@/lib/queries";
import { toFixedMoney } from "@/lib/format";
import { requireSession } from "@/lib/auth";
import { canEditEvent } from "@/lib/event-access";
import { notFound, redirect } from "next/navigation";
import ExpenseEditor from "@/components/expense/expense-editor";
import AppFrame from "@/components/layout/app-frame";
import { BackLink } from "@/components/ui/back-link";
import { meta } from "@/content/en/meta";
import { eventPageMetadata } from "@/lib/event-metadata";
import { fill } from "@/content/format";
import { expense as copy } from "@/content/en/expense";
import { hydrateReceiptSplits } from "@/lib/expense-hydrate";
import { toLedgerExpenses } from "@/lib/ledger-input";
import { tabPeople } from "@/lib/tab-people";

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
  // The event page says why someone can't make changes: not on the tab, or it's settled.
  if (!canEditEvent(viewer.id, detail) || detail.event.settled) redirect(`/e/${token}`);
  const rows = await getExpenses(detail.event.id);
  const row = rows.find((r) => r.expense.id === Number(id));
  if (!row) notFound();
  const { expense, items } = row;
  const groups = await getGroupsForEvent(detail.event.id);
  const { currency } = detail.event;
  const people = tabPeople(detail.participants);
  const splits = hydrateReceiptSplits(row, { peopleIds: people.map((p) => p.id), currency });

  return (
    <AppFrame width="max-w-6xl" className="pb-16">
      <BackLink href={`/e/${token}`}>
        {fill(copy.page.back, { eventName: detail.event.name })}
      </BackLink>
      <h1 className="display mt-3 text-4xl sm:text-5xl">{copy.page.editHeading}</h1>
      <div className="mt-8 pb-4">
        <ExpenseEditor
          token={token}
          people={people}
          groups={groups}
          eventName={detail.event.name}
          currency={currency}
          tabExpenses={toLedgerExpenses(rows)}
          expenseId={expense.id}
          initial={{
            description: expense.description ?? "",
            payerId: expense.payerId,
            items: items.map(({ item }, i) => ({
              id: item.id,
              name: item.name,
              amount: toFixedMoney(item.amountCents, currency),
              quantity: item.quantity > 0 ? String(item.quantity) : "",
              split: splits.lines[i],
            })),
            tax: toFixedMoney(expense.taxCents, currency),
            tip: toFixedMoney(expense.tipCents, currency),
            total: toFixedMoney(expense.totalCents, currency),
            occurredOn: expense.occurredOn ?? "",
            // Postgres returns `HH:MM:SS`; the editor works in `HH:MM`.
            occurredTime: expense.occurredTime?.slice(0, 5) ?? "",
            overall: splits.overall,
            listed: expense.splitMode === "even",
          }}
        />
      </div>
    </AppFrame>
  );
}
