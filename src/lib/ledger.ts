import type { SplitMode, WeightType } from "@/db/schema";

export interface LedgerParticipant {
  id: number;
  name: string;
}

export interface LedgerLineItem {
  id?: number;
  name: string;
  amountCents: number;
  participantIds: number[];
}

export interface LedgerShare {
  participantId?: number;
  groupId?: number;
  lineItemId?: number | null;
  weightType: WeightType;
  weightValue: number;
}

export interface LedgerExpense {
  id?: number;
  payerId: number;
  description?: string;
  taxCents: number;
  tipCents: number;
  totalCents: number;
  splitMode: SplitMode;
  lineItems: LedgerLineItem[];
  shares?: LedgerShare[];
}

export interface LedgerPayment {
  id?: number;
  fromParticipantId: number;
  toParticipantId: number;
  amountCents: number;
  note?: string | null;
  createdAt?: Date;
}

export interface Transfer {
  fromId: number;
  toId: number;
  amountCents: number;
}

/** Add `cents` to the running total kept for `id`. */
function addTo(totals: Map<number, number>, id: number, cents: number): void {
  totals.set(id, (totals.get(id) ?? 0) + cents);
}

function computePaymentTotals(payments: LedgerPayment[]): {
  sent: Map<number, number>;
  received: Map<number, number>;
} {
  const sent = new Map<number, number>();
  const received = new Map<number, number>();
  for (const pay of payments) {
    addTo(sent, pay.fromParticipantId, pay.amountCents);
    addTo(received, pay.toParticipantId, pay.amountCents);
  }
  return { sent, received };
}

function allocatePositive(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total === 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w * total) / sum);
  const floors = exact.map((e) => Math.floor(e));
  let remainder = total - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - floors[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  const out = [...floors];
  for (const { i } of order) {
    if (remainder <= 0) break;
    out[i] += 1;
    remainder -= 1;
  }
  return out;
}

export function allocateByWeights(totalCents: number, weights: number[]): number[] {
  if (totalCents < 0) {
    return allocatePositive(-totalCents, weights).map((v) => -v);
  }
  return allocatePositive(totalCents, weights);
}

export function equalSplit(totalCents: number, count: number): number[] {
  return allocateByWeights(
    totalCents,
    Array.from({ length: count }, () => 1),
  );
}

/**
 * Resolve a set of shares into cents per participant id for a given total.
 *
 * Handles:
 * - explicit participantId rows
 * - groupId rows resolved via groupMemberLookup (live link)
 * - weight types: equal, percent, amount
 * - mixed weight types: exact amounts first, remainder distributed proportionally
 */
function resolveShares(
  shares: LedgerShare[],
  totalCents: number,
  allParticipantIds: number[],
  groupMemberLookup: (groupId: number) => number[],
): Map<number, number> {
  // Aggregate weights per participant
  const participantWeights = new Map<number, number>();
  const participantAmounts = new Map<number, number>();
  const equalIds = new Set<number>();

  for (const share of shares) {
    let pids: number[];
    if (share.participantId != null) {
      pids = [share.participantId];
    } else if (share.groupId != null) {
      pids = groupMemberLookup(share.groupId);
    } else {
      continue;
    }

    for (const pid of pids) {
      if (share.weightType === "amount") {
        addTo(participantAmounts, pid, share.weightValue);
      } else if (share.weightType === "percent") {
        addTo(participantWeights, pid, share.weightValue / 10000);
      } else {
        // Equal weight is presence, not additive: a participant reached via
        // several equal shares — overlapping groups, or a group plus an
        // explicit pick — still counts once. Spec: group members union.
        equalIds.add(pid);
      }
    }
  }
  for (const pid of equalIds) {
    if (!participantAmounts.has(pid)) addTo(participantWeights, pid, 1);
  }

  // No shares resolved. When the input was empty (unassigned item), fall back
  // to an even split so the money is consumed (C1). When share rows existed but
  // resolved to nobody (invalid group, removed members), return nothing rather
  // than silently charging everyone (C31).
  if (participantWeights.size === 0 && participantAmounts.size === 0) {
    if (shares.length > 0) return new Map();
    for (const id of allParticipantIds) {
      participantWeights.set(id, 1);
    }
  }

  // Someone reachable via both an amount and a weight share gets both added
  // together here, so callers read one total per participant (C4).
  const consumed = new Map<number, number>();
  const addSplit = (cents: number, weights: Map<number, number>) => {
    const split = allocateByWeights(cents, [...weights.values()]);
    [...weights.keys()].forEach((id, i) => addTo(consumed, id, split[i]));
  };

  if (participantAmounts.size === 0) {
    addSplit(totalCents, participantWeights);
    return consumed;
  }

  const amountTotal = [...participantAmounts.values()].reduce((a, b) => a + b, 0);
  const remainder = totalCents - amountTotal;
  if (remainder < 0) {
    // Amounts exceed the total: scale them down proportionally so the split
    // still sums to the total. Weight participants consume nothing (C3).
    addSplit(totalCents, participantAmounts);
    return consumed;
  }

  for (const [id, cents] of participantAmounts) addTo(consumed, id, cents);
  if (remainder > 0 && participantWeights.size > 0) {
    addSplit(remainder, participantWeights);
  } else if (remainder > 0) {
    // No weights to take the remainder — leave it on the last amount share.
    addTo(consumed, [...participantAmounts.keys()].at(-1)!, remainder);
  }
  return consumed;
}

/** An expense's whole-receipt shares, the ones an "even" split uses. */
function totalLevelShares(expense: LedgerExpense): LedgerShare[] {
  return (expense.shares ?? []).filter((s) => s.lineItemId == null);
}

/**
 * Split every line item over its own shares, in line order. An item with no
 * shares of its own is unassigned; resolveShares then falls back to an even
 * split across all participants, so the item's money is still consumed and the
 * receipt sums to its total (C1) rather than silently vanishing.
 */
function resolveLineItems(
  expense: LedgerExpense,
  allParticipantIds: number[],
  groupMemberLookup: (groupId: number) => number[],
): { lineItem: LedgerLineItem; consumed: Map<number, number> }[] {
  const sharesByLine = new Map<number, LedgerShare[]>();
  for (const share of expense.shares ?? []) {
    if (share.lineItemId == null) continue;
    const lineShares = sharesByLine.get(share.lineItemId);
    if (lineShares) lineShares.push(share);
    else sharesByLine.set(share.lineItemId, [share]);
  }
  return expense.lineItems.map((lineItem) => {
    const shares = lineItem.id != null ? (sharesByLine.get(lineItem.id) ?? []) : [];
    return {
      lineItem,
      consumed: resolveShares(shares, lineItem.amountCents, allParticipantIds, groupMemberLookup),
    };
  });
}

/**
 * Split an itemized expense's tax, tip, or gap by each participant's line-item
 * subtotal. When nobody has a subtotal to weight by, split it equally.
 */
function allocateBySubtotal(
  amountCents: number,
  subtotal: Map<number, number>,
  allIds: number[],
): number[] {
  const allocation = allocateByWeights(
    amountCents,
    allIds.map((id) => subtotal.get(id) ?? 0),
  );
  if (amountCents !== 0 && allocation.every((v) => v === 0) && allIds.length > 0) {
    return equalSplit(amountCents, allIds.length);
  }
  return allocation;
}

/**
 * What each participant consumed on an itemized expense's line items, before
 * tax, tip, or any gap. Every line item is split over its own shares; an item
 * with none falls back to an even split across `allIds`, so the subtotals sum
 * to the line items' total.
 */
export function itemSubtotals(
  expense: LedgerExpense,
  allIds: number[],
  groupMemberLookup: (groupId: number) => number[],
): Map<number, number> {
  const subtotal = new Map<number, number>(allIds.map((id) => [id, 0]));
  for (const line of resolveLineItems(expense, allIds, groupMemberLookup)) {
    for (const [id, cents] of line.consumed) addTo(subtotal, id, cents);
  }
  return subtotal;
}

/**
 * The part of an itemized expense's total that no line item, tax, or tip
 * accounts for, split by who bears it: each participant's cents, zero for
 * anyone who bears none. Negative when the lines exceed the total (a discount
 * that comes back to those people). Same rule `computeConsumption` applies.
 */
export function unlistedAllocation(
  expense: LedgerExpense,
  allIds: number[],
  groupMemberLookup: (groupId: number) => number[],
): Map<number, number> {
  const itemsTotal = expense.lineItems.reduce((a, b) => a + b.amountCents, 0);
  const gap = expense.totalCents - itemsTotal - expense.taxCents - expense.tipCents;
  const result = new Map<number, number>(allIds.map((id) => [id, 0]));
  if (gap === 0 || allIds.length === 0) return result;
  const allocation = allocateBySubtotal(
    gap,
    itemSubtotals(expense, allIds, groupMemberLookup),
    allIds,
  );
  allIds.forEach((id, i) => result.set(id, allocation[i]));
  return result;
}

export interface Consumption {
  paidCents: Map<number, number>;
  consumedCents: Map<number, number>;
  taxShareCents: Map<number, number>;
  tipShareCents: Map<number, number>;
  otherExtrasShareCents: Map<number, number>;
}

/**
 * The people an "as a total" receipt is split between, in `allIds` order. Its
 * total-level shares resolve to people (groups through their live members);
 * with none, the ledger splits it equally among everyone, so that is everyone.
 */
export function totalSplitParticipantIds(
  expense: LedgerExpense,
  allIds: number[],
  groupMemberLookup: (groupId: number) => number[],
): number[] {
  if (expense.splitMode !== "even") return [];
  const totalShares = totalLevelShares(expense);
  if (totalShares.length === 0) return allIds;
  const reached = new Set<number>();
  for (const share of totalShares) {
    if (share.participantId != null) reached.add(share.participantId);
    else if (share.groupId != null) {
      for (const id of groupMemberLookup(share.groupId)) reached.add(id);
    }
  }
  return allIds.filter((id) => reached.has(id));
}

export function computeConsumption(
  participants: LedgerParticipant[],
  expenses: LedgerExpense[],
  groupMemberLookup: (groupId: number) => number[] = () => [],
): Consumption {
  const paid = new Map<number, number>();
  const consumed = new Map<number, number>();
  const taxShareCents = new Map<number, number>();
  const tipShareCents = new Map<number, number>();
  const otherExtrasShareCents = new Map<number, number>();
  for (const p of participants) {
    paid.set(p.id, 0);
    consumed.set(p.id, 0);
    taxShareCents.set(p.id, 0);
    tipShareCents.set(p.id, 0);
    otherExtrasShareCents.set(p.id, 0);
  }
  const allIds = participants.map((p) => p.id);

  for (const expense of expenses) {
    addTo(paid, expense.payerId, expense.totalCents);

    if (expense.splitMode === "even") {
      // With no total-level shares, resolveShares splits equally between everyone.
      const resolved = resolveShares(
        totalLevelShares(expense),
        expense.totalCents,
        allIds,
        groupMemberLookup,
      );
      for (const [id, cents] of resolved) addTo(consumed, id, cents);
      continue;
    }

    // Itemized: each line item over its own shares. Tax, tip, and any gap are
    // split by each person's subtotal, and their share is kept so the breakdown
    // can read it back (C5).
    const subtotal = itemSubtotals(expense, allIds, groupMemberLookup);
    for (const [id, cents] of subtotal) addTo(consumed, id, cents);

    const itemsTotal = expense.lineItems.reduce((a, b) => a + b.amountCents, 0);
    const otherExtras = expense.totalCents - itemsTotal - expense.taxCents - expense.tipCents;
    const extras: [number, Map<number, number>][] = [
      [expense.taxCents, taxShareCents],
      [expense.tipCents, tipShareCents],
      [otherExtras, otherExtrasShareCents],
    ];
    for (const [extraCents, extraShares] of extras) {
      const allocation = allocateBySubtotal(extraCents, subtotal, allIds);
      allIds.forEach((id, i) => {
        addTo(consumed, id, allocation[i]);
        addTo(extraShares, id, allocation[i]);
      });
    }
  }

  return {
    paidCents: paid,
    consumedCents: consumed,
    taxShareCents,
    tipShareCents,
    otherExtrasShareCents,
  };
}

export function computeNetBalances(
  participants: LedgerParticipant[],
  expenses: LedgerExpense[],
  groupMemberLookup: (groupId: number) => number[] = () => [],
  payments: LedgerPayment[] = [],
): Map<number, number> {
  const { paidCents, consumedCents } = computeConsumption(
    participants,
    expenses,
    groupMemberLookup,
  );
  const { sent, received } = computePaymentTotals(payments);
  const nets = new Map<number, number>();
  for (const p of participants) {
    const paid = paidCents.get(p.id) ?? 0;
    const consumed = consumedCents.get(p.id) ?? 0;
    const rec = received.get(p.id) ?? 0;
    const snt = sent.get(p.id) ?? 0;
    nets.set(p.id, paid - consumed + snt - rec);
  }
  return nets;
}

export function simplifyDebts(nets: Map<number, number>): Transfer[] {
  const balances = new Map(nets);
  const transfers: Transfer[] = [];
  for (;;) {
    let maxCreditor: number | undefined;
    let maxDebtor: number | undefined;
    for (const [id, bal] of balances) {
      if (bal > 0 && (maxCreditor === undefined || bal > (balances.get(maxCreditor) ?? 0))) {
        maxCreditor = id;
      }
      if (bal < 0 && (maxDebtor === undefined || -bal > -(balances.get(maxDebtor) ?? 0))) {
        maxDebtor = id;
      }
    }
    if (maxCreditor === undefined || maxDebtor === undefined) break;
    const credit = balances.get(maxCreditor)!;
    const debit = -balances.get(maxDebtor)!;
    const amount = Math.min(credit, debit);
    transfers.push({ fromId: maxDebtor, toId: maxCreditor, amountCents: amount });
    balances.set(maxCreditor, credit - amount);
    balances.set(maxDebtor, -(debit - amount));
  }
  return transfers;
}

/**
 * A directed cycle in `edges` as an ordered list of ids (the last links back to
 * the first), or null. Nodes and neighbors are visited in ascending id order so
 * the cycle found, and therefore the cancellation result, is deterministic.
 */
function findCycle(ids: number[], edges: Map<number, Map<number, number>>): number[] | null {
  const state = new Map<number, 1 | 2>(); // 1 = on the current path, 2 = finished
  const path: number[] = [];
  const visit = (id: number): number[] | null => {
    state.set(id, 1);
    path.push(id);
    const next = Array.from(edges.get(id)?.keys() ?? []).sort((a, b) => a - b);
    for (const n of next) {
      if (state.get(n) === 1) return path.slice(path.indexOf(n));
      if (state.get(n) === undefined) {
        const found = visit(n);
        if (found) return found;
      }
    }
    state.set(id, 2);
    path.pop();
    return null;
  };
  for (const id of ids) {
    if (state.get(id) === undefined) {
      const found = visit(id);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Direct (unsimplified) settlement: each participant pays back the payers of
 * what they consumed, netted only within each pair and never routed through a
 * third participant. Payments reduce the debt between their two parties, and
 * debts that form a loop are cancelled around it (see the loop step below).
 *
 * Consumption is computed one expense at a time through computeConsumption, so
 * splitting, rounding and extras allocation match the net balances exactly; per
 * participant, incoming minus outgoing transfers equals computeNetBalances.
 */
export function directTransfers(
  participants: LedgerParticipant[],
  expenses: LedgerExpense[],
  groupMemberLookup: (groupId: number) => number[] = () => [],
  payments: LedgerPayment[] = [],
): Transfer[] {
  // owed.get(from).get(to): cents `from` owes `to`, before pair netting.
  const owed = new Map<number, Map<number, number>>();
  const add = (from: number, to: number, cents: number) => {
    if (from === to || cents === 0) return;
    const row = owed.get(from) ?? new Map<number, number>();
    row.set(to, (row.get(to) ?? 0) + cents);
    owed.set(from, row);
  };

  for (const expense of expenses) {
    const { consumedCents } = computeConsumption(participants, [expense], groupMemberLookup);
    for (const [id, cents] of consumedCents) add(id, expense.payerId, cents);
  }
  for (const pay of payments) add(pay.fromParticipantId, pay.toParticipantId, -pay.amountCents);

  const ids = new Set<number>();
  for (const [from, row] of owed) {
    ids.add(from);
    for (const to of row.keys()) ids.add(to);
  }
  const sorted = Array.from(ids).sort((a, b) => a - b);

  // Net each pair into at most one directed debt: edges.get(from).get(to) > 0.
  const edges = new Map<number, Map<number, number>>(sorted.map((id) => [id, new Map()]));
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      const d = (owed.get(a)?.get(b) ?? 0) - (owed.get(b)?.get(a) ?? 0);
      if (d > 0) edges.get(a)!.set(b, d);
      else if (d < 0) edges.get(b)!.set(a, -d);
    }
  }

  // Cancel loops (A owes B, B owes C, C owes A): subtract the loop's smallest
  // debt from each edge on it. Nets are unchanged, no new edge is ever created,
  // and each pass removes at least one edge. Without loops, a settled tab (all
  // nets zero) has no edges left, matching simplified mode's "all settled".
  for (let cycle = findCycle(sorted, edges); cycle; cycle = findCycle(sorted, edges)) {
    let min = Infinity;
    for (let k = 0; k < cycle.length; k++) {
      min = Math.min(min, edges.get(cycle[k])!.get(cycle[(k + 1) % cycle.length])!);
    }
    for (let k = 0; k < cycle.length; k++) {
      const from = edges.get(cycle[k])!;
      const to = cycle[(k + 1) % cycle.length];
      const left = from.get(to)! - min;
      if (left === 0) from.delete(to);
      else from.set(to, left);
    }
  }

  const transfers: Transfer[] = [];
  for (const [fromId, row] of edges) {
    for (const [toId, amountCents] of row) transfers.push({ fromId, toId, amountCents });
  }
  return transfers.sort(
    (x, y) => y.amountCents - x.amountCents || x.fromId - y.fromId || x.toId - y.toId,
  );
}

export interface ParticipantBreakdown {
  participantId: number;
  items: {
    expenseId: number;
    expenseDescription: string | undefined;
    /** How this receipt was split; `customWeights` only applies to "even". */
    splitMode: SplitMode;
    customWeights: boolean;
    /** Line-item name, or null for a share of the whole receipt. */
    itemName: string | null;
    itemAmountCents: number;
    shareCents: number;
  }[];
  paymentsSent: {
    paymentId: number | undefined;
    toParticipantId: number;
    amountCents: number;
    note: string | null | undefined;
    createdAt: Date | undefined;
  }[];
  paymentsReceived: {
    paymentId: number | undefined;
    fromParticipantId: number;
    amountCents: number;
    note: string | null | undefined;
    createdAt: Date | undefined;
  }[];
  taxShareCents: number;
  tipShareCents: number;
  otherExtrasShareCents: number;
  totalPaymentsSentCents: number;
  totalPaymentsReceivedCents: number;
  totalConsumedCents: number;
  totalPaidCents: number;
  netCents: number;
}

export function computeParticipantBreakdown(
  participants: LedgerParticipant[],
  expenses: LedgerExpense[],
  participantId: number,
  groupMemberLookup: (groupId: number) => number[] = () => [],
  precomputed?: Consumption,
  payments: LedgerPayment[] = [],
): ParticipantBreakdown {
  const consumption = precomputed ?? computeConsumption(participants, expenses, groupMemberLookup);
  const paid = consumption.paidCents.get(participantId) ?? 0;
  const consumed = consumption.consumedCents.get(participantId) ?? 0;

  const paymentsSent: ParticipantBreakdown["paymentsSent"] = [];
  const paymentsReceived: ParticipantBreakdown["paymentsReceived"] = [];
  let totalPaymentsSentCents = 0;
  let totalPaymentsReceivedCents = 0;
  for (const pay of payments) {
    if (pay.fromParticipantId === participantId) {
      paymentsSent.push({
        paymentId: pay.id,
        toParticipantId: pay.toParticipantId,
        amountCents: pay.amountCents,
        note: pay.note,
        createdAt: pay.createdAt,
      });
      totalPaymentsSentCents += pay.amountCents;
    }
    if (pay.toParticipantId === participantId) {
      paymentsReceived.push({
        paymentId: pay.id,
        fromParticipantId: pay.fromParticipantId,
        amountCents: pay.amountCents,
        note: pay.note,
        createdAt: pay.createdAt,
      });
      totalPaymentsReceivedCents += pay.amountCents;
    }
  }

  const items: ParticipantBreakdown["items"] = [];

  const allIds = participants.map((p) => p.id);

  for (const expense of expenses) {
    if (expense.splitMode === "even") {
      const totalShares = totalLevelShares(expense);
      const shareCents = resolveShares(
        totalShares,
        expense.totalCents,
        allIds,
        groupMemberLookup,
      ).get(participantId);
      // A default split lists everyone, even at zero; explicit shares list only
      // the people who owe something.
      if (shareCents !== undefined && (shareCents > 0 || totalShares.length === 0)) {
        items.push({
          expenseId: expense.id ?? 0,
          expenseDescription: expense.description,
          splitMode: "even",
          customWeights: totalShares.some((s) => s.weightType !== "equal"),
          itemName: null,
          itemAmountCents: expense.totalCents,
          shareCents,
        });
      }
      continue;
    }

    // Extras are allocated in computeConsumption; the breakdown reads the
    // per-participant totals from that pass so the parts always reconcile
    // with totalConsumedCents (C5).
    for (const line of resolveLineItems(expense, allIds, groupMemberLookup)) {
      const shareCents = line.consumed.get(participantId) ?? 0;
      if (shareCents <= 0) continue;
      items.push({
        expenseId: expense.id ?? 0,
        expenseDescription: expense.description,
        splitMode: "itemized",
        customWeights: false,
        itemName: line.lineItem.name,
        itemAmountCents: line.lineItem.amountCents,
        shareCents,
      });
    }
  }

  return {
    participantId,
    items,
    paymentsSent,
    paymentsReceived,
    taxShareCents: consumption.taxShareCents.get(participantId) ?? 0,
    tipShareCents: consumption.tipShareCents.get(participantId) ?? 0,
    otherExtrasShareCents: consumption.otherExtrasShareCents.get(participantId) ?? 0,
    totalPaymentsSentCents,
    totalPaymentsReceivedCents,
    totalConsumedCents: consumed,
    totalPaidCents: paid,
    netCents: paid - consumed + totalPaymentsSentCents - totalPaymentsReceivedCents,
  };
}
