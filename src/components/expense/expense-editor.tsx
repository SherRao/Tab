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
import { formatCents, toCents } from "@/lib/format";
import type { LedgerExpense } from "@/lib/ledger";
import { readReceipt, type EditorItem, type SplitScope } from "@/lib/receipt-payload";
import { previewReceipt } from "@/lib/receipt-preview";
import {
  asLeftover,
  asWhole,
  EVERYONE,
  isCustom,
  kindOf,
  toggleGroup,
  togglePerson,
  withoutGroup,
  type SplitValue,
} from "@/lib/split-value";
import type { TabPerson } from "@/lib/tab-people";
import { Field } from "@/components/ui/field";
import { InfoBadge } from "@/components/ui/info-badge";
import { MoneyInput } from "@/components/ui/money-input";
import { Notice } from "@/components/ui/notice";
import { ClaimTiles } from "./claim-tiles";
import { GroupCreateModal } from "./group-create-modal";
import type { EditorGroup } from "./group-pill-row";
import { ItemFields, ItemLine, type LineClaim } from "./item-line";
import { ReceiptDateFields } from "./receipt-date-fields";
import { receiptProblemText } from "./receipt-problem-text";
import { ShareSummary } from "./share-summary";
import { SplitPicker } from "./split-picker";
import { SplitSummary } from "./split-summary";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { expense } from "@/content/en/expense";

const copy = expense.editor;
const LINK =
  "label-mono px-1 py-0.5 text-accent-strong underline-offset-4 transition-colors hover:underline";

export type { EditorGroup };

export interface ExpenseEditorProps {
  token: string;
  /** Everyone on the tab, in the order they were added. */
  people: TabPerson[];
  groups?: EditorGroup[];
  eventName?: string;
  /** ISO code of the tab's currency; every amount is in its minor unit. */
  currency: string;
  /** The tab's receipts, so the preview rounds spare cents as the tab will. */
  tabExpenses: LedgerExpense[];
  expenseId?: number;
  initial: {
    description: string;
    payerId: number | undefined;
    items: EditorItem[];
    tax: string;
    tip: string;
    total: string;
    /** Purchase date (`YYYY-MM-DD`) and time (`HH:MM`); blank or omitted when unset. */
    occurredOn?: string;
    occurredTime?: string;
    /** The whole receipt's split, or Everything else's when it has items. */
    overall: SplitValue;
    /** A receipt split as a whole whose items are only listed. */
    listed?: boolean;
  };
}

/** The shared new/edit receipt form: a total and its split, with items as optional detail. */
export default function ExpenseEditor({
  token,
  people,
  groups: initialGroups = [],
  eventName = "",
  currency,
  tabExpenses,
  expenseId,
  initial,
}: ExpenseEditorProps) {
  const router = useRouter();
  const [description, setDescription] = useState(initial.description);
  const [payerId, setPayerId] = useState<number | undefined>(initial.payerId);
  const [items, setItems] = useState<EditorItem[]>(initial.items);
  const [overall, setOverall] = useState<SplitValue>(initial.overall);
  const [listed, setListed] = useState((initial.listed ?? false) && initial.items.length > 0);
  const [tax, setTax] = useState(initial.tax);
  const [tip, setTip] = useState(initial.tip);
  // Stays on once shown for its amounts, so clearing one doesn't take the field away.
  const [hasExtras, setHasExtras] = useState(
    toCents(initial.tax, currency) !== 0 || toCents(initial.tip, currency) !== 0,
  );
  // What the user typed, or the total the expense opened with. While it is null
  // the Total field follows the line items.
  const [enteredTotal, setEnteredTotal] = useState<string | null>(initial.total || null);
  const [occurredOn, setOccurredOn] = useState(initial.occurredOn ?? "");
  const [occurredTime, setOccurredTime] = useState(initial.occurredTime ?? "");
  const dateRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const addItemRef = useRef<HTMLButtonElement>(null);
  /** The one open split: a line by its id, or `overall`. */
  const [openId, setOpenId] = useState<number | "overall" | null>(null);
  const [addedId, setAddedId] = useState<number | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [claimerId, setClaimerId] = useState(initial.payerId ?? people[0]?.id);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Live copy of the event's groups so create/edit reflects immediately; the
  // server action's revalidate keeps the event page in sync.
  const [groups, setGroups] = useState<EditorGroup[]>(initialGroups);
  /** `scope` is the split that selects a new group: a line by its id, or `overall`. */
  const [groupModal, setGroupModal] = useState<
    { mode: "create"; scope: number | "overall" } | { mode: "edit"; id: number } | null
  >(null);
  const [groupError, setGroupError] = useState<string | null>(null);

  const peopleIds = useMemo(() => people.map((p) => p.id), [people]);
  const { receipt, split, membersOf } = useMemo(() => {
    const membersById = new Map(groups.map((g) => [g.id, g.memberIds]));
    const lookup = (groupId: number) => membersById.get(groupId) ?? [];
    const read = readReceipt(
      { items, tax, tip, enteredTotal, overall, listed },
      { peopleIds, membersOf: lookup, currency },
    );
    return {
      receipt: read,
      split: previewReceipt(read, {
        expenseId,
        people,
        expenses: tabExpenses,
        membersOf: lookup,
      }),
      membersOf: lookup,
    };
  }, [
    items,
    tax,
    tip,
    enteredTotal,
    overall,
    listed,
    groups,
    people,
    peopleIds,
    currency,
    expenseId,
    tabExpenses,
  ]);
  const { payload, overallCents, problems, total } = receipt;
  const itemized = payload.splitMode === "itemized";
  const byItem = items.length > 0 && !listed;

  /** Cents each person bears of one split, once it can be worked out. */
  const sharesOf = (scope: SplitScope): Map<number, number> | undefined => {
    if (!split) return undefined;
    if (scope === "overall") return itemized ? split.everythingElseShareCents : split.consumedCents;
    return split.lines[receipt.lineIndexes.indexOf(scope)]?.consumed;
  };

  const problemText = (problem: (typeof problems)[number]) =>
    receiptProblemText(problem, {
      currency,
      nameOf: (id) => people.find((p) => p.id === id)?.name ?? "?",
    });
  /** The problem with one split, shown inside its picker. */
  const issueOf = (scope: SplitScope): string | null => {
    const problem = problems.find((p) => p.kind !== "amount" && p.scope === scope);
    return problem ? problemText(problem) : null;
  };
  /** The first problem, named, shown beside Save. */
  const blockedBy = ((): string | null => {
    const problem = problems[0];
    if (!problem) return null;
    const issue = problemText(problem);
    if (problem.kind === "amount") return issue;
    if (problem.scope === "overall") {
      return byItem ? fill(copy.scopedIssue, { scope: copy.everythingElse, issue }) : issue;
    }
    const scope =
      items[problem.scope].name.trim() || fill(copy.unnamedLine, { line: problem.scope + 1 });
    return fill(copy.scopedIssue, { scope, issue });
  })();

  function patchItem(id: number, patch: (item: EditorItem) => EditorItem) {
    setItems((prev) => prev.map((item) => (item.id === id ? patch(item) : item)));
  }

  function patchFields(id: number, fields: Partial<EditorItem>) {
    patchItem(id, (item) => ({
      ...item,
      ...fields,
      // Stored unit weights are fractions of the stored quantity.
      ...("quantity" in fields &&
        kindOf(item.split) === "units" && { split: { ...item.split, stored: undefined } }),
    }));
  }

  function changeSplit(scope: number | "overall", change: (split: SplitValue) => SplitValue) {
    if (scope === "overall") setOverall(change);
    else patchItem(scope, (item) => ({ ...item, split: change(item.split) }));
  }

  function addItem() {
    const id = Math.max(0, ...items.map((item) => item.id)) + 1;
    // The split chosen so far now covers what the items leave.
    if (items.length === 0) setOverall(asLeftover);
    setItems((prev) => [...prev, { id, name: "", amount: "", quantity: "", split: EVERYONE }]);
    setClaiming(false);
    setAddedId(id);
    setOpenId(id);
  }

  function removeItem(id: number) {
    if (items.length === 1) {
      setOverall(asWhole);
      setClaiming(false);
      if (tax.trim() || tip.trim()) setHasExtras(true);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
    setOpenId(null);
    addItemRef.current?.focus();
  }

  function splitByItem() {
    setListed(false);
    setOverall(asLeftover);
    setItems((prev) => prev.map((item) => ({ ...item, split: EVERYONE })));
    setOpenId(null);
  }

  /** Why a split can't be changed by claiming, which only adds and removes names. */
  function claimBlock(value: SplitValue): string | null {
    const { blocked } = expense.claim;
    if (value.who !== "mixed" && value.groupIds.length > 0) return blocked.group;
    if (!isCustom(value)) return null;
    return kindOf(value) === "units" ? blocked.units : blocked.custom;
  }

  function lineClaim(item: EditorItem): LineClaim | null {
    if (!claiming) return null;
    return {
      claimed: item.split.who === "chosen" && item.split.participantIds.includes(claimerId),
      color: people.find((p) => p.id === claimerId)?.color,
      blocked: claimBlock(item.split),
      onToggle: () => changeSplit(item.id, (value) => togglePerson(value, claimerId, peopleIds)),
    };
  }

  async function handleSave() {
    if (payerId === undefined || blockedBy) return;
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
      if (payload.totalCents <= 0) {
        setSaveError(copy.errors.invalidTotal);
        return;
      }
      const submitted = {
        ...payload,
        payerId,
        description,
        occurredOn: occurred.occurredOn,
        occurredTime: occurred.occurredTime,
        items: payload.items.map((item) => ({
          ...item,
          name: item.name || copy.defaultItemName,
        })),
      };
      const result = expenseId
        ? await updateExpenseAction(token, expenseId, submitted)
        : await saveExpenseAction(token, submitted);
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
      } else if (groupModal) {
        const { scope } = groupModal;
        const result = await createGroupAction(token, name, memberIds);
        if (!result.ok) return setGroupError(actionErrorMessage(result.code));
        const { id } = result;
        setGroups((prev) => [...prev, { id, name, memberIds }]);
        changeSplit(scope, (value) => toggleGroup(value, id, peopleIds));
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
      setOverall((prev) => withoutGroup(prev, id, peopleIds));
      setItems((prev) =>
        prev.map((item) => ({ ...item, split: withoutGroup(item.split, id, peopleIds) })),
      );
      setGroupModal(null);
      router.refresh();
    } catch (e) {
      unstable_rethrow(e);
      setGroupError(expense.groups.errors.delete);
    }
  }

  const editingGroup =
    groupModal?.mode === "edit" ? groups.find((g) => g.id === groupModal.id) : undefined;

  const picker = (at: SplitScope) => {
    const item = at === "overall" ? null : items[at];
    const scope = item ? item.id : "overall";
    return (
      <SplitPicker
        split={item ? item.split : overall}
        onChange={(next) => changeSplit(scope, () => next)}
        people={people}
        groups={groups}
        currency={currency}
        quantity={item ? Number.parseInt(item.quantity) || 0 : 0}
        allowProportional={!item && byItem}
        sharesCents={sharesOf(at)}
        issue={issueOf(at)}
        onEditGroup={(id) => showGroupModal({ mode: "edit", id })}
        onNewGroup={() => showGroupModal({ mode: "create", scope })}
      />
    );
  };
  const who = (value: SplitValue) => (
    <SplitSummary split={value} people={people} membersOf={membersOf} outlined={claiming} />
  );
  const toggleOpen = (id: number | "overall") => {
    setAddedId(null);
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
      {groupModal && (
        <GroupCreateModal
          eventName={eventName}
          participants={people}
          initialName={editingGroup?.name}
          initialMemberIds={editingGroup?.memberIds}
          error={groupError}
          onSave={handleGroupSave}
          onDelete={groupModal.mode === "edit" ? () => handleGroupDelete(groupModal.id) : undefined}
          onCancel={() => showGroupModal(null)}
        />
      )}
      {/* The scroll margin keeps a focused control clear of the bar at the bottom of phones. */}
      <div className="receipt-card receipt-edge max-lg:[&_:is(a,button,input,select)]:scroll-mb-64">
        <div className="receipt-lined space-y-7 p-6 pb-8 sm:p-8 sm:pb-9">
          <Field label={copy.description} htmlFor="receipt-description">
            <input
              id="receipt-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={copy.descriptionPlaceholder}
              className="input-ink mt-1.5"
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label={copy.paidBy} htmlFor="receipt-payer">
              <select
                id="receipt-payer"
                value={payerId ?? ""}
                onChange={(e) => setPayerId(Number(e.target.value))}
                className={`input-ink mt-1.5 ${payerId === undefined ? "text-stone-400" : ""}`}
              >
                <option value="" disabled>
                  {copy.selectPayer}
                </option>
                {people.map((p) => (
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
                ariaLabel={copy.total}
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

          {!byItem && (
            <section>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="label-mono text-stone-500">{copy.split}</h2>
                  <div className="mt-1 text-sm">{who(overall)}</div>
                </div>
                <button
                  type="button"
                  aria-expanded={openId === "overall"}
                  onClick={() => toggleOpen("overall")}
                  className={`${LINK} -mr-1`}
                >
                  {openId === "overall" ? copy.closeSplit : copy.changeSplit}
                </button>
              </div>
              {openId === "overall" && <div className="mt-3">{picker("overall")}</div>}
            </section>
          )}

          {listed && (
            <section>
              <h2 className="label-mono text-stone-500">{copy.listed.heading}</h2>
              <p className="mt-1 text-sm text-stone-500">{copy.listed.note}</p>
              <ul className="mt-2 space-y-1 font-mono text-sm tabular-nums">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-1">
                    <span className="min-w-0 break-words">{item.name}</span>
                    <InfoBadge text={common.listedItem} />
                    <span className="leader-dots" />
                    <span>{formatCents(toCents(item.amount, currency), currency)}</span>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={splitByItem} className="btn-ghost btn-sm mt-3">
                {copy.listed.splitByItem}
              </button>
            </section>
          )}

          {!listed && (
            <section>
              {byItem && (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="label-mono text-stone-500">{copy.items}</h2>
                    {people.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setClaiming((prev) => !prev);
                          setOpenId(null);
                        }}
                        className={`${LINK} -mr-1`}
                      >
                        {claiming ? expense.claim.stop : expense.claim.start}
                      </button>
                    )}
                  </div>
                  {claiming && (
                    <div className="mt-2">
                      <ClaimTiles
                        people={people}
                        claimerId={claimerId}
                        onPick={setClaimerId}
                        sharesCents={split?.consumedCents}
                        currency={currency}
                      />
                    </div>
                  )}
                  <ul className="mt-3 space-y-2">
                    {items.map((item, index) => {
                      const cents = toCents(item.amount, currency);
                      return (
                        <ItemLine
                          key={item.id}
                          name={item.name.trim()}
                          quantity={Number.parseInt(item.quantity) || 0}
                          amount={
                            cents >= 0 ? formatCents(cents, currency) : expense.summary.unknown
                          }
                          who={who(item.split)}
                          badge={cents === 0 ? expense.item.noAmount : undefined}
                          open={openId === item.id}
                          onToggle={() => toggleOpen(item.id)}
                          claim={lineClaim(item)}
                          onRemove={() => removeItem(item.id)}
                        >
                          <ItemFields
                            item={item}
                            onPatch={(fields) => patchFields(item.id, fields)}
                            currency={currency}
                            autoFocus={addedId === item.id}
                          />
                          {picker(index)}
                        </ItemLine>
                      );
                    })}
                    {overallCents > 0 && (
                      <ItemLine
                        name={copy.everythingElse}
                        amount={formatCents(overallCents, currency)}
                        who={who(overall)}
                        open={openId === "overall"}
                        onToggle={() => toggleOpen("overall")}
                        claim={
                          claiming
                            ? {
                                claimed: false,
                                color: undefined,
                                blocked: expense.claim.blocked.everythingElse,
                                onToggle: () => {},
                              }
                            : null
                        }
                      >
                        {picker("overall")}
                      </ItemLine>
                    )}
                  </ul>
                </>
              )}
              <div className={byItem ? "mt-2" : ""}>
                <button
                  ref={addItemRef}
                  type="button"
                  onClick={addItem}
                  className={`${LINK} -ml-1`}
                >
                  {byItem ? copy.addItem : copy.addItems}
                </button>
                {!byItem && <span className="label-mono text-stone-500">{copy.addItemsHint}</span>}
              </div>
            </section>
          )}

          {(items.length > 0 || hasExtras) && (
            <section className="grid grid-cols-2 gap-4">
              <Field label={copy.tax}>
                <MoneyInput
                  value={tax}
                  onChange={setTax}
                  currency={currency}
                  ariaLabel={copy.tax}
                />
              </Field>
              <Field label={copy.tip}>
                <MoneyInput
                  value={tip}
                  onChange={setTip}
                  currency={currency}
                  ariaLabel={copy.tip}
                />
              </Field>
            </section>
          )}

          {itemized && overallCents < 0 && (
            <Notice tone="warning">
              {fill(copy.discount, { amount: formatCents(-overallCents, currency) })}
            </Notice>
          )}
        </div>
      </div>

      <ShareSummary
        people={people}
        sharesCents={split?.consumedCents}
        totalCents={payload.totalCents}
        currency={currency}
        note={
          itemized && payload.taxCents + payload.tipCents > 0
            ? expense.summary.extrasNote
            : undefined
        }
        issue={blockedBy ?? saveError}
      >
        <button
          type="button"
          disabled={saving || payerId === undefined || blockedBy !== null}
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
      </ShareSummary>
    </div>
  );
}
