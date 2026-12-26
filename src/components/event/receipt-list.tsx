import Link from "next/link";
import type { SplitMode } from "@/db/schema";
import { formatOccurred } from "@/lib/expense-dates";
import { formatCents } from "@/lib/format";
import { deleteExpenseAction } from "@/lib/actions";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { ConfirmDeleteButton } from "@/components/ui/confirm-delete-button";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";
import { InfoBadge } from "@/components/ui/info-badge";
import { PersonChip } from "@/components/ui/person-chip";

const copy = event.receipts;

interface ReceiptItemRow {
  id: number;
  name: string;
  amountCents: number;
  /** Same order as `participantNames`. */
  participantIds: number[];
  participantNames: string[];
}

export interface ReceiptCardData {
  expense: {
    id: number;
    description: string | null;
    payerId: number;
    taxCents: number;
    tipCents: number;
    totalCents: number;
    splitMode: SplitMode;
    occurredOn: string | null;
    occurredTime: string | null;
  };
  items: ReceiptItemRow[];
  /** Who bears the part of the total no line item, tax, or tip accounts for. */
  unlistedParticipantIds: number[];
  /** Whether that part has a split of its own, rather than following the lines. */
  leftoverIsSplit: boolean;
  /** Who a receipt split as a whole is split between (empty for itemized ones). */
  sharedWithIds: number[];
}

const TILTS = ["sm:-rotate-[0.4deg]", "", "sm:rotate-[0.4deg]"];

export function ReceiptList({
  token,
  receipts,
  nameOf,
  colorOf,
  canEdit,
  currency,
}: {
  token: string;
  receipts: ReceiptCardData[];
  nameOf: Map<number, string>;
  /** Each person's color on this tab, by participant id. */
  colorOf: Map<number, number>;
  /** Adding, editing, and deleting are for people on the tab; others only read. */
  canEdit: boolean;
  currency: string;
}) {
  return (
    <section>
      <SectionHeading>{copy.heading}</SectionHeading>
      {receipts.length === 0 ? (
        <EmptyState
          message={copy.empty}
          action={canEdit ? { href: `/e/${token}/expenses/new`, label: copy.addFirst } : undefined}
        />
      ) : (
        <ul className="mt-6 space-y-7">
          {receipts.map(
            ({ expense, items, sharedWithIds, unlistedParticipantIds, leftoverIsSplit }, idx) => (
              <li key={expense.id} className={TILTS[idx % 3]}>
                <ReceiptCard
                  token={token}
                  expense={expense}
                  items={items}
                  sharedWithIds={sharedWithIds}
                  unlistedParticipantIds={unlistedParticipantIds}
                  leftoverIsSplit={leftoverIsSplit}
                  nameOf={nameOf}
                  colorOf={colorOf}
                  canEdit={canEdit}
                  currency={currency}
                />
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function ReceiptCard({
  token,
  expense,
  items,
  sharedWithIds,
  unlistedParticipantIds,
  leftoverIsSplit,
  nameOf,
  colorOf,
  canEdit,
  currency,
}: {
  token: string;
  expense: ReceiptCardData["expense"];
  items: ReceiptItemRow[];
  sharedWithIds: number[];
  unlistedParticipantIds: number[];
  leftoverIsSplit: boolean;
  nameOf: Map<number, string>;
  colorOf: Map<number, number>;
  canEdit: boolean;
  currency: string;
}) {
  const when = formatOccurred(expense.occurredOn, expense.occurredTime);
  // The total is what was paid. Any gap between it and the lines, tax, and tip
  // is shared out by the ledger, so name the people who bear it.
  const listedCents =
    items.reduce((sum, item) => sum + item.amountCents, 0) + expense.taxCents + expense.tipCents;
  const unlistedCents = expense.totalCents - listedCents;
  const unlistedLabel =
    unlistedCents < 0
      ? copy.unlistedDiscount
      : leftoverIsSplit
        ? copy.everythingElse
        : copy.unlisted;
  return (
    <article className="receipt-card receipt-edge receipt-lined group p-5 pb-7 sm:p-6 sm:pb-8">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-lg font-medium">{expense.description || copy.untitled}</h3>
          <p className="label-mono mt-1 text-stone-500">
            {fill(when ? copy.metaDated : copy.meta, {
              name: nameOf.get(expense.payerId) ?? "",
              when: when ?? "",
            })}
          </p>
        </div>
        <span className="shrink-0 font-mono text-xl font-semibold tabular-nums">
          {formatCents(expense.totalCents, currency)}
        </span>
      </div>

      {sharedWithIds.length > 0 && (
        <ul aria-label={copy.sharedWith} className="mt-3 flex flex-wrap gap-1 text-xs">
          {sharedWithIds.map((id) => (
            <li key={id}>
              <PersonChip name={nameOf.get(id) ?? "?"} color={colorOf.get(id)} />
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <>
          <div className="rule-dashed mt-4" />
          <ul className="mt-2 space-y-1.5 font-mono text-sm tabular-nums">
            {items.map((item) => (
              <li key={item.id} className="flex items-baseline gap-2">
                <span className="min-w-0">
                  {item.name}
                  {expense.splitMode === "even" && (
                    <InfoBadge
                      text={common.listedItem}
                      wrapperClassName="ml-1 inline-flex align-middle"
                    />
                  )}
                  {item.participantNames.length > 0 && (
                    <span className="ml-2 inline-flex flex-wrap gap-1 align-baseline text-xs">
                      {item.participantNames.map((name, i) => (
                        <span key={item.participantIds[i]}>
                          {/* Read as a list; the chips' gaps separate them on screen. */}
                          {i > 0 && <span className="sr-only">, </span>}
                          <PersonChip name={name} color={colorOf.get(item.participantIds[i])} />
                        </span>
                      ))}
                    </span>
                  )}
                </span>
                <span className="leader-dots hidden sm:block" />
                <span className="ml-auto shrink-0">{formatCents(item.amountCents, currency)}</span>
              </li>
            ))}
            {(expense.taxCents > 0 || expense.tipCents > 0) && (
              <li className="flex items-baseline gap-2 pt-0.5 text-xs text-stone-500">
                <span>
                  {[
                    expense.taxCents > 0 &&
                      fill(copy.tax, { amount: formatCents(expense.taxCents, currency) }),
                    expense.tipCents > 0 &&
                      fill(copy.tip, { amount: formatCents(expense.tipCents, currency) }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <span className="leader-dots" />
              </li>
            )}
            {unlistedCents !== 0 && (
              <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 pt-0.5 text-xs text-stone-500">
                <span>
                  {fill(unlistedLabel, { amount: formatCents(Math.abs(unlistedCents), currency) })}
                </span>
                <span className="inline-flex flex-wrap gap-1">
                  {unlistedParticipantIds.map((id) => (
                    <PersonChip key={id} name={nameOf.get(id) ?? "?"} color={colorOf.get(id)} />
                  ))}
                </span>
              </li>
            )}
          </ul>
        </>
      )}

      {canEdit && (
        <div className="mt-4 flex items-center gap-2 text-stone-600 opacity-80 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
          <Link
            href={`/e/${token}/expenses/${expense.id}/edit`}
            className="label-mono px-1 py-0.5 transition-colors hover:text-accent-strong hover:underline"
          >
            {common.actions.edit}
          </Link>
          <form action={deleteExpenseAction} className="flex">
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="expenseId" value={expense.id} />
            <ConfirmDeleteButton message={copy.deleteConfirm} />
          </form>
        </div>
      )}
    </article>
  );
}
