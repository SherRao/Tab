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

/** Add every entry of `cents` to the running totals. */
function addAll(totals: Map<number, number>, cents: Map<number, number>): void {
  for (const [id, value] of cents) addTo(totals, id, value);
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

/**
 * Each participant's running rounding error across a tab: cents given minus
 * exact share, as fixed-point integers with `CARRY_SCALE` units to the cent.
 */
type Carry = Map<number, bigint>;

// `BigInt()` calls rather than `1n` literals, which the ES2017 target rejects.
const ZERO = BigInt(0);
const CARRY_SCALE = BigInt(10 ** 12);
/** Carries are compared to 10^-6 cent, so truncation never breaks a true tie. */
const TIE_UNIT = BigInt(10 ** 6);

/** Round to the nearest `TIE_UNIT`. */
function roundForTies(value: bigint): bigint {
  const half = TIE_UNIT / BigInt(2);
  return (value + (value < ZERO ? -half : half)) / TIE_UNIT;
}

/**
 * Split `totalCents` by integer `weights`. Every share is its exact value
 * rounded down or up, and the spare cents go to whoever is furthest behind
 * their exact share, counting what `carry` holds from earlier splits; ties go
 * to the earlier position. A negative total splits its magnitude and negates
 * it. `carry` is updated in place, keyed by `ids`; with none passed, this is
 * plain largest-remainder rounding.
 */
export function allocateByWeights(
  totalCents: number,
  weights: number[],
  carry: Carry = new Map(),
  ids: number[] = weights.map((_, i) => i),
): number[] {
  const sum = BigInt(weights.reduce((a, b) => a + b, 0));
  if (sum <= ZERO || totalCents === 0) return weights.map(() => 0);

  const sign = totalCents < 0 ? -1 : 1;
  const signed = (value: bigint) => (sign < 0 ? -value : value);
  const magnitude = BigInt(Math.abs(totalCents));
  let spare = Math.abs(totalCents);
  const parts = weights.map((weight, i) => {
    const product = BigInt(weight) * magnitude;
    const floor = Number(product / sum);
    const fraction = ((product % sum) * CARRY_SCALE) / sum;
    spare -= floor;
    return {
      cents: floor,
      divides: product % sum === ZERO,
      // How far ahead this person would be if they got no spare cent.
      ahead: signed(carry.get(ids[i]) ?? ZERO) - fraction,
    };
  });
  const order = parts
    .filter((part) => !part.divides)
    .map((part) => ({ part, key: roundForTies(part.ahead) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  for (const { part } of order.slice(0, spare)) {
    part.cents += 1;
    part.ahead += CARRY_SCALE;
  }
  parts.forEach((part, i) => carry.set(ids[i], signed(part.ahead)));
  return parts.map((part) => (part.cents === 0 ? 0 : sign * part.cents));
}

export function equalSplit(
  totalCents: number,
  count: number,
  carry?: Carry,
  ids?: number[],
): number[] {
  return allocateByWeights(
    totalCents,
    Array.from({ length: count }, () => 1),
    carry,
    ids,
  );
}

/** An equal share's weight, in the basis points percent shares are stored in. */
const EQUAL_WEIGHT = 10000;

/**
 * Resolve a set of shares into cents per participant id for a given total.
 *
 * Handles:
 * - explicit participantId rows
 * - groupId rows resolved via groupMemberLookup (live link)
 * - weight types: equal, percent, amount
 * - mixed weight types: exact amounts first, remainder distributed proportionally
 *
 * Weighted splits read and update the tab's `carry`; fixed amounts are exact.
 */
function resolveShares(
  shares: LedgerShare[],
  totalCents: number,
  allParticipantIds: number[],
  groupMemberLookup: (groupId: number) => number[],
  carry: Carry,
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
        addTo(participantWeights, pid, share.weightValue);
      } else {
        // Equal weight is presence, not additive: a participant reached via
        // several equal shares — overlapping groups, or a group plus an
        // explicit pick — still counts once. Spec: group members union.
        equalIds.add(pid);
      }
    }
  }
  for (const pid of equalIds) {
    if (!participantAmounts.has(pid)) addTo(participantWeights, pid, EQUAL_WEIGHT);
  }

  // No shares resolved. When the input was empty (unassigned item), fall back
  // to an even split so the money is consumed (C1). When share rows existed but
  // resolved to nobody (invalid group, removed members), return nothing rather
  // than silently charging everyone (C31).
  if (participantWeights.size === 0 && participantAmounts.size === 0) {
    if (shares.length > 0) return new Map();
    for (const id of allParticipantIds) {
      participantWeights.set(id, EQUAL_WEIGHT);
    }
  }

  // Someone reachable via both an amount and a weight share gets both added
  // together here, so callers read one total per participant (C4).
  const consumed = new Map<number, number>();
  const addSplit = (cents: number, weights: Map<number, number>) => {
    // Tab order, not share-row order, decides ties. Anyone not on the tab goes last.
    const ids = [...new Set([...allParticipantIds, ...weights.keys()])].filter((id) =>
      weights.has(id),
    );
    const split = allocateByWeights(
      cents,
      ids.map((id) => weights.get(id)!),
      carry,
      ids,
    );
    ids.forEach((id, i) => addTo(consumed, id, split[i]));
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

/** Shares of the whole receipt on an "even" split, or of the leftover on an itemized one. */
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
  carry: Carry,
): LineSplit[] {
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
      consumed: resolveShares(
        shares,
        lineItem.amountCents,
        allParticipantIds,
        groupMemberLookup,
        carry,
      ),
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
  carry: Carry,
): Map<number, number> {
  const weights = allIds.map((id) => subtotal.get(id) ?? 0);
  const allocation = weights.some((w) => w > 0)
    ? allocateByWeights(amountCents, weights, carry, allIds)
    : equalSplit(amountCents, allIds.length, carry, allIds);
  return new Map(allIds.map((id, i) => [id, allocation[i]]));
}

/** One line item and the cents each person consumed of it. */
interface LineSplit {
  lineItem: LedgerLineItem;
  consumed: Map<number, number>;
}

/** Who bears what on one receipt, as rounded by the tab-wide pass. */
export interface ExpenseSplit {
  expense: LedgerExpense;
  /** Itemized receipts only, in line order. */
  lines: LineSplit[];
  /** Itemized receipts only: an "even" split folds tax and tip into the total. */
  taxShareCents: Map<number, number>;
  tipShareCents: Map<number, number>;
  /**
   * The leftover of an itemized total (what no line item, tax, or tip accounts
   * for) split by its own shares. Empty when it has none or isn't positive.
   */
  everythingElseShareCents: Map<number, number>;
  /**
   * The same leftover when it has no shares of its own, in proportion to
   * subtotals. Negative when the lines exceed the total (a discount that comes
   * back).
   */
  otherExtrasShareCents: Map<number, number>;
  consumedCents: Map<number, number>;
}

/**
 * Split one receipt, updating the tab's `carry`. Itemized: each line item over
 * its own shares, then a positive leftover over the total-level shares, then
 * tax and tip by each person's subtotal, leftover included. A leftover without
 * shares that reach anyone goes last instead, by subtotal. The order decides
 * who gets spare cents, so changing it changes saved receipts.
 */
function splitExpense(
  expense: LedgerExpense,
  allIds: number[],
  groupMemberLookup: (groupId: number) => number[],
  carry: Carry,
): ExpenseSplit {
  if (expense.splitMode === "even") {
    return {
      expense,
      lines: [],
      taxShareCents: new Map(),
      tipShareCents: new Map(),
      everythingElseShareCents: new Map(),
      otherExtrasShareCents: new Map(),
      // With no total-level shares, resolveShares splits equally between everyone.
      consumedCents: resolveShares(
        totalLevelShares(expense),
        expense.totalCents,
        allIds,
        groupMemberLookup,
        carry,
      ),
    };
  }

  const lines = resolveLineItems(expense, allIds, groupMemberLookup, carry);
  const subtotal = new Map<number, number>();
  for (const line of lines) addAll(subtotal, line.consumed);

  const itemsTotal = expense.lineItems.reduce((a, b) => a + b.amountCents, 0);
  const leftover = expense.totalCents - itemsTotal - expense.taxCents - expense.tipCents;
  const leftoverShares = totalLevelShares(expense);
  const everythingElseShareCents =
    leftover > 0 && leftoverShares.length > 0
      ? resolveShares(leftoverShares, leftover, allIds, groupMemberLookup, carry)
      : new Map<number, number>();
  addAll(subtotal, everythingElseShareCents);
  const otherExtras = everythingElseShareCents.size > 0 ? 0 : leftover;

  const taxShareCents = allocateBySubtotal(expense.taxCents, subtotal, allIds, carry);
  const tipShareCents = allocateBySubtotal(expense.tipCents, subtotal, allIds, carry);
  const otherExtrasShareCents = allocateBySubtotal(otherExtras, subtotal, allIds, carry);

  const consumedCents = new Map(subtotal);
  for (const extra of [taxShareCents, tipShareCents, otherExtrasShareCents]) {
    addAll(consumedCents, extra);
  }
  return {
    expense,
    lines,
    taxShareCents,
    tipShareCents,
    everythingElseShareCents,
    otherExtrasShareCents,
    consumedCents,
  };
}

/**
 * The one pass that rounds a tab. Receipts are split in the order they were
 * entered (by id; those without one come last, in the order given), carrying
 * each person's rounding error along so spare cents even out. The result is in
 * the order of `expenses`.
 */
function splitExpenses(
  expenses: LedgerExpense[],
  allIds: number[],
  groupMemberLookup: (groupId: number) => number[],
): ExpenseSplit[] {
  const carry: Carry = new Map();
  const splits: ExpenseSplit[] = [];
  const entryOrder = expenses
    .map((expense, index) => ({ expense, index, id: expense.id ?? Infinity }))
    .sort((a, b) => (a.id === b.id ? 0 : a.id - b.id));
  for (const { expense, index } of entryOrder) {
    splits[index] = splitExpense(expense, allIds, groupMemberLookup, carry);
  }
  return splits;
}

export interface Consumption {
  paidCents: Map<number, number>;
  consumedCents: Map<number, number>;
  taxShareCents: Map<number, number>;
  tipShareCents: Map<number, number>;
  otherExtrasShareCents: Map<number, number>;
  /** Each receipt's own split, in the order the expenses were given. */
  splits: ExpenseSplit[];
}

/**
 * The people a receipt split as a whole is split between, in `allIds` order. Its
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

  const splits = splitExpenses(expenses, allIds, groupMemberLookup);
  for (const split of splits) {
    addTo(paid, split.expense.payerId, split.expense.totalCents);
    addAll(consumed, split.consumedCents);
    addAll(taxShareCents, split.taxShareCents);
    addAll(tipShareCents, split.tipShareCents);
    addAll(otherExtrasShareCents, split.otherExtrasShareCents);
  }

  return {
    paidCents: paid,
    consumedCents: consumed,
    taxShareCents,
    tipShareCents,
    otherExtrasShareCents,
    splits,
  };
}

export function computeNetBalances(
  participants: LedgerParticipant[],
  expenses: LedgerExpense[],
  groupMemberLookup: (groupId: number) => number[] = () => [],
  payments: LedgerPayment[] = [],
  precomputed?: Consumption,
): Map<number, number> {
  const { paidCents, consumedCents } =
    precomputed ?? computeConsumption(participants, expenses, groupMemberLookup);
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
 * Each receipt's consumption comes from the same tab-wide pass as the net
 * balances, so per participant, incoming minus outgoing transfers equals
 * computeNetBalances.
 */
export function directTransfers(
  participants: LedgerParticipant[],
  expenses: LedgerExpense[],
  groupMemberLookup: (groupId: number) => number[] = () => [],
  payments: LedgerPayment[] = [],
  precomputed?: Consumption,
): Transfer[] {
  // owed.get(from).get(to): cents `from` owes `to`, before pair netting.
  const owed = new Map<number, Map<number, number>>();
  const add = (from: number, to: number, cents: number) => {
    if (from === to || cents === 0) return;
    const row = owed.get(from) ?? new Map<number, number>();
    row.set(to, (row.get(to) ?? 0) + cents);
    owed.set(from, row);
  };

  const { splits } = precomputed ?? computeConsumption(participants, expenses, groupMemberLookup);
  for (const { expense, consumedCents } of splits) {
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
    /** A line item, the leftover split by its own shares, or the whole receipt. */
    kind: "line" | "everythingElse" | "whole";
    /** Line-item name; null for the other kinds. */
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

  // Every share is read back from the tab-wide pass, never split again here, so
  // the parts always reconcile with totalConsumedCents (C5).
  for (const { expense, lines, everythingElseShareCents, consumedCents } of consumption.splits) {
    if (expense.splitMode === "even") {
      const totalShares = totalLevelShares(expense);
      const shareCents = consumedCents.get(participantId);
      // A default split lists everyone, even at zero; explicit shares list only
      // the people who owe something.
      if (shareCents !== undefined && (shareCents > 0 || totalShares.length === 0)) {
        items.push({
          expenseId: expense.id ?? 0,
          expenseDescription: expense.description,
          kind: "whole",
          itemName: null,
          itemAmountCents: expense.totalCents,
          shareCents,
        });
      }
      continue;
    }

    for (const line of lines) {
      const shareCents = line.consumed.get(participantId) ?? 0;
      if (shareCents <= 0) continue;
      items.push({
        expenseId: expense.id ?? 0,
        expenseDescription: expense.description,
        kind: "line",
        itemName: line.lineItem.name,
        itemAmountCents: line.lineItem.amountCents,
        shareCents,
      });
    }
    const restCents = everythingElseShareCents.get(participantId) ?? 0;
    if (restCents > 0) {
      items.push({
        expenseId: expense.id ?? 0,
        expenseDescription: expense.description,
        kind: "everythingElse",
        itemName: null,
        itemAmountCents: [...everythingElseShareCents.values()].reduce((a, b) => a + b, 0),
        shareCents: restCents,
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
