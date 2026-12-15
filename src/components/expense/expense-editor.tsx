"use client";

import { useMemo, useRef, useState } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import {
  createGroupAction,
  deleteGroupAction,
  saveExpenseAction,
  updateGroupAction,
  updateExpenseAction,
} from "@/lib/actions";
import { actionErrorMessage } from "@/lib/action-errors";
import { parseOccurred } from "@/lib/expense-dates";
import { formatCents, toCents, toFixedMoney } from "@/lib/format";
import { buildItemShares, type ItemSplitInput } from "@/lib/item-shares";
import type { SplitMode } from "@/lib/ledger";
import { checkTotalShares } from "@/lib/share-rules";
import { ChipToggleGroup } from "@/components/ui/chip-toggle-group";
import { ErrorNote } from "@/components/ui/error-note";
import { Field } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { Notice } from "@/components/ui/notice";
import { groupSplitShares, sharesForSelection } from "./share-state";
import { LineItemRow, emptyItem, isAssigned, type EditorItem } from "./line-item-row";
import { ReceiptDateFields } from "./receipt-date-fields";
import { SplitModeSelector } from "./split-mode-selector";
import { TotalSharesPanel, type ShareConfig } from "./total-shares-panel";
import { GroupPillRow, type EditorGroup } from "./group-pill-row";
import { GroupCreateModal } from "./group-create-modal";
import { common } from "@/content/en/common";
import { fill, fillPlural } from "@/content/format";
import { expense } from "@/content/en/expense";

const copy = expense.editor;

export interface EditorParticipant {
  id: number;
  name: string;
}

export type { EditorItem };

export type { EditorGroup };

export interface ExpenseEditorProps {
  token: string;
  participants: EditorParticipant[];
  groups?: EditorGroup[];
  eventName?: string;
  /** ISO code of the tab's currency; every amount is in its minor unit. */
  currency: string;
  expenseId?: number;
  initial?: {
    description: string;
    payerId: number | undefined;
    items: EditorItem[];
    tax: string;
    tip: string;
    total: string;
    /** Purchase date (`YYYY-MM-DD`) and time (`HH:MM`); blank or omitted when unset. */
    occurredOn?: string;
    occurredTime?: string;
    splitMode: "itemized" | "even";
    selectedParticipantIds: number[];
    /** Groups selected for an "As a total" split; each splits equally by live members. */
    selectedGroupIds?: number[];
    /** Stored whole-expense weights; omit to default everyone to an equal share. */
    shares?: ShareConfig[];
  };
}

export default function ExpenseEditor({
  token,
  participants,
  groups: initialGroups = [],
  eventName = "",
  currency,
  expenseId,
  initial,
}: ExpenseEditorProps) {
  const router = useRouter();
  const [description, setDescription] = useState(initial?.description ?? "");
  const [payerId, setPayerId] = useState<number | undefined>(initial?.payerId);
  const [items, setItems] = useState<EditorItem[]>(initial?.items ?? [emptyItem()]);
  const [tax, setTax] = useState(initial?.tax ?? "");
  const [tip, setTip] = useState(initial?.tip ?? "");
  // What the user typed, or the total the expense opened with. While it is null
  // the Total field follows the line items.
  const [enteredTotal, setEnteredTotal] = useState<string | null>(initial?.total || null);
  const [occurredOn, setOccurredOn] = useState(initial?.occurredOn ?? "");
  const [occurredTime, setOccurredTime] = useState(initial?.occurredTime ?? "");
  const dateRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const [splitMode, setSplitMode] = useState<SplitMode>(initial?.splitMode ?? "itemized");
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<number[]>(
    initial?.selectedParticipantIds ?? participants.map((p) => p.id),
  );
  const [shares, setShares] = useState<ShareConfig[]>(() => {
    // Custom weights must survive a round-trip through the edit page; falling
    // back to "equal" here silently destroys a saved percent/amount split.
    if (initial?.shares?.length) return initial.shares;
    const ids = initial?.selectedParticipantIds ?? participants.map((p) => p.id);
    return sharesForSelection([], ids);
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Live copy of the event's groups so create/edit reflects immediately; the
  // server action's revalidate keeps the event page in sync.
  const [groups, setGroups] = useState<EditorGroup[]>(initialGroups);
  const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>(
    initial?.selectedGroupIds ?? [],
  );
  const [groupModal, setGroupModal] = useState<
    { mode: "create" } | { mode: "edit"; id: number } | null
  >(null);
  const [groupError, setGroupError] = useState<string | null>(null);

  // Members reachable through a selected group; explicit picks for these people
  // are redundant, so a group split forces an equal share for everyone in it.
  const groupMemberIds = useMemo(() => {
    const set = new Set<number>();
    for (const g of groups) {
      if (selectedGroupIds.includes(g.id)) g.memberIds.forEach((id) => set.add(id));
    }
    return set;
  }, [groups, selectedGroupIds]);
  const usingGroups = selectedGroupIds.length > 0;
  const headCount = new Set([...groupMemberIds, ...selectedParticipantIds]).size;

  const computed = useMemo(() => {
    let itemsSum = 0;
    let unreadableLine = false;
    for (const it of items) {
      const c = toCents(it.amount, currency);
      if (Number.isNaN(c)) unreadableLine = true;
      else itemsSum += c;
    }
    const expected = itemsSum + toCents(tax, currency) + toCents(tip, currency);
    const autoTotal = expected > 0 ? toFixedMoney(expected, currency) : "";
    const total = enteredTotal ?? autoTotal;
    // NaN when the tax, tip, or total is unreadable. Saving is blocked then, so
    // there is no mismatch to warn about.
    const difference = toCents(total, currency) - expected;
    const discrepancy = unreadableLine || Number.isNaN(difference) ? 0 : difference;
    const unassigned = items.filter(
      (it) => !isAssigned(it) && toCents(it.amount, currency) > 0,
    ).length;
    return { itemsSum, expected, total, discrepancy, unassigned };
  }, [items, tax, tip, enteredTotal]);
  const { total } = computed;

  // Custom "as a total" shares the server would reject. Same rules as the
  // save actions (`checkTotalShares`), so Save is blocked here with a reason
  // instead of failing after the round trip.
  const shareIssue = useMemo(() => {
    if (splitMode !== "even" || usingGroups) return null;
    // An unreadable total is reported on save; don't compare shares against it.
    const totalCents = toCents(total, currency);
    if (Number.isNaN(totalCents)) return null;
    const problem = checkTotalShares(shares, totalCents);
    if (!problem) return null;
    switch (problem.kind) {
      case "amount_over":
        return fill(copy.shareIssues.amountOver, {
          sum: formatCents(problem.sumCents, currency),
          total: formatCents(problem.totalCents, currency),
        });
      case "amount_under":
        return fill(copy.shareIssues.amountUnder, {
          sum: formatCents(problem.sumCents, currency),
          missing: formatCents(problem.totalCents - problem.sumCents, currency),
          total: formatCents(problem.totalCents, currency),
        });
      case "percent_not_100":
        return fill(
          problem.afterFixedAmounts
            ? copy.shareIssues.percentNot100AfterFixed
            : copy.shareIssues.percentNot100,
          {
            percent: (problem.sumBasisPoints / 100).toFixed(1).replace(/\.0$/, ""),
          },
        );
      case "percent_mixed_with_equal":
        return copy.shareIssues.percentMixedWithEqual;
    }
  }, [splitMode, usingGroups, shares, total]);

  function updateItem(idx: number, patch: Partial<EditorItem>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function toggleAssignee(idx: number, pid: number) {
    const item = items[idx];
    const has = item.participantIds.includes(pid);
    updateItem(idx, {
      participantIds: has
        ? item.participantIds.filter((x) => x !== pid)
        : [...item.participantIds, pid],
    });
  }

  function toggleItemGroup(idx: number, gid: number) {
    const item = items[idx];
    updateItem(idx, {
      groupIds: item.groupIds.includes(gid)
        ? item.groupIds.filter((x) => x !== gid)
        : [...item.groupIds, gid],
    });
  }

  function assignAllToItem(idx: number) {
    updateItem(idx, { participantIds: participants.map((p) => p.id), groupIds: [] });
  }

  /**
   * Build the `expense_shares` payload.
   *
   * Itemized weights are scoped to a line item by `itemIndex` (an index into
   * the same filtered item list sent as `items`); the action resolves it to the
   * real line item id once the rows exist. Every assigned item emits shares —
   * an item left out entirely would consume nothing.
   */
  function buildShares(payloadItems: ItemSplitInput[]) {
    if (splitMode === "even") {
      if (usingGroups) {
        return groupSplitShares(selectedGroupIds, selectedParticipantIds, groupMemberIds);
      }
      return shares.map((s) => ({
        participantId: s.participantId,
        lineItemId: null,
        weightType: s.weightType,
        weightValue: s.weightValue,
      }));
    }
    return buildItemShares(payloadItems);
  }

  async function handleSave() {
    if (payerId === undefined || shareIssue) return;
    setSaving(true);
    setSaveError(null);
    try {
      // A partly typed date or time reads as blank; only `badInput` tells them apart.
      // A cleared date drops its time even if the field never blurred.
      const occurred = parseOccurred(occurredOn, occurredOn ? occurredTime : "");
      if (dateRef.current?.validity.badInput || (!occurred.ok && occurred.field === "date")) {
        setSaveError(copy.errors.invalidDate);
        return;
      }
      if (timeRef.current?.validity.badInput || !occurred.ok) {
        setSaveError(copy.errors.invalidTime);
        return;
      }
      const badLine = items.findIndex((it) => Number.isNaN(toCents(it.amount, currency)));
      if (badLine >= 0) {
        setSaveError(fill(copy.errors.invalidLineAmount, { line: badLine + 1 }));
        return;
      }
      const taxCents = toCents(tax, currency);
      if (Number.isNaN(taxCents)) {
        setSaveError(copy.errors.invalidTax);
        return;
      }
      const tipCents = toCents(tip, currency);
      if (Number.isNaN(tipCents)) {
        setSaveError(copy.errors.invalidTip);
        return;
      }
      // Checked after the amounts it can be summed from, so their errors come first.
      const totalCents = toCents(total, currency);
      if (Number.isNaN(totalCents) || totalCents <= 0) {
        setSaveError(copy.errors.invalidTotal);
        return;
      }
      // Itemized splits need at least one line, and every line someone is
      // assigned to needs a name. Checked on the raw lines, since blank ones are dropped below.
      if (splitMode === "itemized") {
        if (items.some((it) => isAssigned(it) && !it.name.trim())) {
          setSaveError(copy.errors.itemNameRequired);
          return;
        }
        if (items.every((it) => !it.name.trim() && !it.amount.trim())) {
          setSaveError(copy.errors.itemsRequired);
          return;
        }
      }
      const filteredItems = items
        .filter((it) => it.name.trim() || it.amount.trim())
        .map((it) => ({
          name: it.name.trim() || copy.defaultItemName,
          amountCents: toCents(it.amount, currency),
          participantIds: it.participantIds,
          groupIds: it.groupIds,
          quantity: parseInt(it.quantity) || 0,
          participantQuantities: it.participantQuantities,
        }));

      const payloadShares = buildShares(filteredItems);

      const payload = {
        payerId,
        description,
        taxCents,
        tipCents,
        totalCents,
        splitMode,
        occurredOn: occurred.occurredOn,
        occurredTime: occurred.occurredTime,
        items: filteredItems,
        shares: payloadShares,
      };
      const result = expenseId
        ? await updateExpenseAction(token, expenseId, payload)
        : await saveExpenseAction(token, payload);
      if (result.ok) router.push(`/e/${token}`);
      else setSaveError(actionErrorMessage(result.code, currency));
    } catch (e) {
      unstable_rethrow(e);
      setSaveError(copy.errors.saveFailed);
    } finally {
      setSaving(false);
    }
  }

  function showGroupModal(next: typeof groupModal) {
    setGroupError(null);
    setGroupModal(next);
  }

  async function handleGroupSave(name: string, memberIds: number[]) {
    setGroupError(null);
    try {
      if (groupModal?.mode === "edit") {
        const id = groupModal.id;
        const result = await updateGroupAction(token, id, name, memberIds);
        if (!result.ok) return setGroupError(actionErrorMessage(result.code));
        setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, name, memberIds } : g)));
      } else {
        const result = await createGroupAction(token, name, memberIds);
        if (!result.ok) return setGroupError(actionErrorMessage(result.code));
        const { id } = result;
        setGroups((prev) => [...prev, { id, name, memberIds }]);
        setSelectedGroupIds((prev) => [...prev, id]);
      }
      setGroupModal(null);
      router.refresh();
    } catch (e) {
      unstable_rethrow(e);
      setGroupError(expense.groups.errors.save);
    }
  }

  async function handleGroupDelete(id: number) {
    setGroupError(null);
    try {
      const result = await deleteGroupAction(token, id);
      if (!result.ok) return setGroupError(actionErrorMessage(result.code));
      setGroups((prev) => prev.filter((g) => g.id !== id));
      setSelectedGroupIds((prev) => prev.filter((gid) => gid !== id));
      setGroupModal(null);
      router.refresh();
    } catch (e) {
      unstable_rethrow(e);
      setGroupError(expense.groups.errors.delete);
    }
  }

  const editingGroup =
    groupModal?.mode === "edit" ? groups.find((g) => g.id === groupModal.id) : undefined;

  return (
    <div className="receipt-card receipt-edge">
      {groupModal && (
        <GroupCreateModal
          eventName={eventName}
          participants={participants}
          initialName={editingGroup?.name}
          initialMemberIds={editingGroup?.memberIds}
          error={groupError}
          onSave={handleGroupSave}
          onDelete={groupModal.mode === "edit" ? () => handleGroupDelete(groupModal.id) : undefined}
          onCancel={() => showGroupModal(null)}
        />
      )}
      <div className="receipt-lined space-y-7 p-6 pb-8 sm:p-8 sm:pb-9">
        <Field label={copy.description}>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={copy.descriptionPlaceholder}
            className="input-ink mt-1.5"
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label={copy.paidBy}>
            <select
              value={payerId ?? ""}
              onChange={(e) => setPayerId(Number(e.target.value))}
              className={`input-ink mt-1.5 ${payerId === undefined ? "text-stone-400" : ""}`}
            >
              <option value="" disabled>
                {copy.selectPayer}
              </option>
              {participants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={copy.total}>
            <MoneyInput
              value={total}
              onChange={setEnteredTotal}
              // A field left empty goes back to following the line items.
              onBlur={() => {
                if (enteredTotal?.trim() === "") setEnteredTotal(null);
              }}
              currency={currency}
              className="font-semibold"
            />
          </Field>
        </div>

        <ReceiptDateFields
          date={occurredOn}
          time={occurredTime}
          onChange={(next) => {
            setOccurredOn(next.date);
            setOccurredTime(next.time);
          }}
          dateRef={dateRef}
          timeRef={timeRef}
        />

        <SplitModeSelector value={splitMode} onChange={setSplitMode} />

        {splitMode === "itemized" && (
          <section>
            <h2 className="label-mono text-stone-500">{copy.lineItems}</h2>
            <ul className="mt-3 space-y-3">
              {items.map((item, idx) => (
                <LineItemRow
                  key={idx}
                  item={item}
                  participants={participants}
                  groups={groups}
                  onPatch={(patch) => updateItem(idx, patch)}
                  onToggleAssignee={(pid) => toggleAssignee(idx, pid)}
                  onToggleGroup={(gid) => toggleItemGroup(idx, gid)}
                  onAssignAll={() => assignAllToItem(idx)}
                  onRemove={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  removable={items.length > 1}
                  currency={currency}
                />
              ))}
            </ul>
            <div className="mt-2 flex items-center justify-between">
              <p className="label-mono text-stone-500 tabular-nums">
                {fill(copy.itemsSoFar, { amount: formatCents(computed.itemsSum, currency) })}
              </p>
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, emptyItem()])}
                className="label-mono px-1 py-0.5 text-accent-strong underline-offset-4 transition-colors hover:underline"
              >
                {copy.addItem}
              </button>
            </div>
          </section>
        )}

        {splitMode === "even" && (
          <section>
            <h2 className="label-mono text-stone-500">{copy.splitBetween}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <ChipToggleGroup
                size="md"
                participants={participants}
                selectedIds={selectedParticipantIds}
                lockedIds={[...groupMemberIds]}
                showSelectAll
                onToggle={(pid) =>
                  setSelectedParticipantIds((prev) => {
                    const next = prev.includes(pid)
                      ? prev.filter((x) => x !== pid)
                      : [...prev, pid];
                    setShares(sharesForSelection(shares, next));
                    return next;
                  })
                }
              />
            </div>

            <GroupPillRow
              groups={groups}
              selectedGroupIds={selectedGroupIds}
              onToggle={(gid) =>
                setSelectedGroupIds((prev) =>
                  prev.includes(gid) ? prev.filter((x) => x !== gid) : [...prev, gid],
                )
              }
              onEdit={(gid) => showGroupModal({ mode: "edit", id: gid })}
              onNew={() => showGroupModal({ mode: "create" })}
            />

            {usingGroups ? (
              <Notice tone="neutral" className="mt-4">
                {fillPlural(headCount, copy.groupSplitNote)}
              </Notice>
            ) : (
              <div className="mt-4">
                <TotalSharesPanel
                  participants={participants}
                  shares={shares}
                  totalCents={toCents(total, currency) || 0}
                  onChange={setShares}
                  currency={currency}
                />
              </div>
            )}
          </section>
        )}

        <section className="grid grid-cols-2 gap-3">
          <Field label={copy.tax}>
            <MoneyInput value={tax} onChange={setTax} currency={currency} />
          </Field>
          <Field label={copy.tip}>
            <MoneyInput value={tip} onChange={setTip} currency={currency} />
          </Field>
        </section>

        {splitMode === "itemized" && computed.discrepancy !== 0 && (
          <Notice tone="warning">
            {fill(copy.discrepancy, {
              items: toFixedMoney(computed.itemsSum, currency),
              expected: toFixedMoney(computed.expected, currency),
              entered: toFixedMoney(toCents(total, currency), currency),
              difference: `${computed.discrepancy > 0 ? "+" : ""}${toFixedMoney(computed.discrepancy, currency)}`,
            })}
          </Notice>
        )}
        {splitMode === "itemized" && computed.unassigned > 0 && (
          <Notice tone="warning">{fillPlural(computed.unassigned, copy.unassigned)}</Notice>
        )}
        {shareIssue && <ErrorNote variant="form">{shareIssue}</ErrorNote>}
        {saveError && <ErrorNote variant="form">{saveError}</ErrorNote>}
      </div>

      <div className="sticky bottom-0 z-10 flex gap-3 border-t border-dashed border-foreground/25 bg-paper px-6 py-4 sm:px-8">
        <button
          type="button"
          disabled={saving || payerId === undefined || shareIssue !== null}
          onClick={handleSave}
          className="btn-ink flex-1 disabled:cursor-not-allowed"
        >
          {saving
            ? common.pending.saving
            : expenseId
              ? common.actions.saveChanges
              : copy.saveReceipt}
        </button>
        <button type="button" onClick={() => router.push(`/e/${token}`)} className="btn-ghost">
          {common.actions.cancel}
        </button>
      </div>
      <p className="label-mono pb-6 text-center text-stone-500 sm:pb-7">
        {fill(copy.footerNote, { mode: expense.splitModes[splitMode].label })}
      </p>
    </div>
  );
}
