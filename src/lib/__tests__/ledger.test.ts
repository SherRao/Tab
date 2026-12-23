import { describe, expect, it } from "vitest";
import {
  allocateByWeights,
  computeConsumption,
  computeNetBalances,
  computeParticipantBreakdown,
  directTransfers,
  equalSplit,
  simplifyDebts,
  totalSplitParticipantIds,
  type LedgerExpense,
  type LedgerParticipant,
  type LedgerPayment,
} from "../ledger";

const P = (id: number, name: string): LedgerParticipant => ({ id, name });

describe("allocateByWeights", () => {
  it("allocates proportionally: $60 vs $30 with $9 tax gives $6 and $3", () => {
    const result = allocateByWeights(900, [6000, 3000]);
    expect(result).toEqual([600, 300]);
  });

  it("sum of allocations always equals the source amount", () => {
    for (let trial = 0; trial < 200; trial++) {
      const total = Math.floor(Math.random() * 100000);
      const n = 1 + Math.floor(Math.random() * 8);
      const weights = Array.from({ length: n }, () => Math.floor(Math.random() * 10000));
      // With no weight at all there is nobody to charge; that case is tested below.
      weights[0] += 1;
      const alloc = allocateByWeights(total, weights);
      expect(alloc.reduce((a, b) => a + b, 0)).toBe(total);
    }
  });

  it("allocates nothing when every weight is zero", () => {
    expect(allocateByWeights(500, [0, 0])).toEqual([0, 0]);
  });

  it("handles negative totals symmetrically", () => {
    const pos = allocateByWeights(101, [1, 1, 2]);
    const neg = allocateByWeights(-101, [1, 1, 2]);
    expect(neg).toEqual(pos.map((v) => -v));
  });

  it("equalSplit distributes remainder cents to earlier participants", () => {
    expect(equalSplit(100, 3)).toEqual([34, 33, 33]);
    expect(equalSplit(90, 3)).toEqual([30, 30, 30]);
  });
});

describe("computeNetBalances", () => {
  const alice = P(1, "Alice");
  const bob = P(2, "Bob");
  const carol = P(3, "Carol");

  it("single expense: payer who consumed part is owed the rest", () => {
    const nets = computeNetBalances(
      [alice, bob],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 9000,
          splitMode: "even",
          lineItems: [],
          shares: [
            { participantId: 1, weightType: "equal", weightValue: 10000 },
            { participantId: 2, weightType: "equal", weightValue: 10000 },
          ],
        },
      ],
    );
    expect(nets.get(1)).toBe(4500);
    expect(nets.get(2)).toBe(-4500);
  });

  it("shared $30 line item between two people charges $15 each", () => {
    const nets = computeNetBalances(
      [alice, bob],
      [
        {
          payerId: 3,
          taxCents: 0,
          tipCents: 0,
          totalCents: 3000,
          splitMode: "itemized",
          lineItems: [{ id: 1, name: "App", amountCents: 3000, participantIds: [1, 2] }],
          shares: [
            { participantId: 1, lineItemId: 1, weightType: "equal", weightValue: 10000 },
            { participantId: 2, lineItemId: 1, weightType: "equal", weightValue: 10000 },
          ],
        },
      ],
    );
    const carolNets = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 3,
          taxCents: 0,
          tipCents: 0,
          totalCents: 3000,
          splitMode: "itemized",
          lineItems: [{ id: 1, name: "App", amountCents: 3000, participantIds: [1, 2] }],
          shares: [
            { participantId: 1, lineItemId: 1, weightType: "equal", weightValue: 10000 },
            { participantId: 2, lineItemId: 1, weightType: "equal", weightValue: 10000 },
          ],
        },
      ],
    );
    expect(nets.get(1)).toBe(-1500);
    expect(nets.get(2)).toBe(-1500);
    expect(carolNets.get(1)).toBe(-1500);
    expect(carolNets.get(2)).toBe(-1500);
    expect(carolNets.get(3)).toBe(3000);
  });

  it("itemized expense with no shares splits each item across everyone", () => {
    // participantIds alone no longer assign anything: item-level shares are the
    // one record. With none, every item is unassigned and spread evenly.
    const nets = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 100,
          totalCents: 1100,
          splitMode: "itemized",
          lineItems: [{ id: 1, name: "Pie", amountCents: 1000, participantIds: [2] }],
        },
      ],
    );
    // Pie 1000 -> 334/333/333; tip 100 by those subtotals -> 33/34/33,
    // its spare cent going to Bob because Alice took the pie's.
    expect(nets.get(1)).toBe(1100 - 367);
    expect(nets.get(2)).toBe(-367);
    expect(nets.get(3)).toBe(-366);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("proportional tax allocation: A $60, B $30, tax $9 -> $6 and $3", () => {
    const nets = computeNetBalances(
      [alice, bob],
      [
        {
          payerId: 1,
          taxCents: 900,
          tipCents: 0,
          totalCents: 9900,
          splitMode: "itemized",
          lineItems: [
            { id: 1, name: "A food", amountCents: 6000, participantIds: [1] },
            { id: 2, name: "B food", amountCents: 3000, participantIds: [2] },
          ],
          shares: [
            { participantId: 1, lineItemId: 1, weightType: "equal", weightValue: 10000 },
            { participantId: 2, lineItemId: 2, weightType: "equal", weightValue: 10000 },
          ],
        },
      ],
    );
    expect(nets.get(1)).toBe(9900 - 6600);
    expect(nets.get(2)).toBe(-3300);
  });

  it("even mode with shares divides total equally among selected participants", () => {
    const nets = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 9000,
          splitMode: "even",
          lineItems: [],
          shares: [
            { participantId: 1, weightType: "equal", weightValue: 10000 },
            { participantId: 2, weightType: "equal", weightValue: 10000 },
            { participantId: 3, weightType: "equal", weightValue: 10000 },
          ],
        },
      ],
    );
    expect(nets.get(1)).toBe(6000);
    expect(nets.get(2)).toBe(-3000);
    expect(nets.get(3)).toBe(-3000);
  });

  it("balances sum to zero across a messy multi-expense event", () => {
    const dave = P(4, "Dave");
    const expenses: LedgerExpense[] = [
      {
        payerId: 1,
        taxCents: 256,
        tipCents: 600,
        totalCents: 4056,
        splitMode: "itemized",
        lineItems: [
          { name: "Tacos", amountCents: 2400, participantIds: [1, 2] },
          { name: "Guac", amountCents: 800, participantIds: [1, 3] },
        ],
      },
      {
        payerId: 4,
        taxCents: 0,
        tipCents: 0,
        totalCents: 2500,
        splitMode: "even",
        lineItems: [],
        shares: [
          { participantId: 2, weightType: "equal", weightValue: 10000 },
          { participantId: 4, weightType: "equal", weightValue: 10000 },
        ],
      },
    ];
    const nets = computeNetBalances([alice, bob, carol, dave], expenses);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("a participant with both amount and percent shares is not double-counted (C4)", () => {
    const expenses: LedgerExpense[] = [
      {
        payerId: 2,
        taxCents: 0,
        tipCents: 0,
        totalCents: 1000,
        splitMode: "even",
        lineItems: [],
        shares: [
          { participantId: 1, weightType: "amount", weightValue: 400 },
          { participantId: 1, weightType: "percent", weightValue: 5000 },
          { participantId: 2, weightType: "equal", weightValue: 10000 },
        ],
      },
    ];
    const b = computeParticipantBreakdown([alice, bob], expenses, 1);
    // Alice's displayed split row must equal her total consumption, not just
    // the first of her two share rows.
    const rowSum = b.items.reduce((s, i) => s + i.shareCents, 0);
    expect(rowSum).toBe(b.totalConsumedCents);
    const nets = computeNetBalances([alice, bob], expenses);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("amount shares exceeding the total are scaled down, not conjured (C3)", () => {
    // Alice's $12 alone exceeds the $10 total; Bob has an equal (weight) share.
    const nets = computeNetBalances(
      [alice, bob],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 1000,
          splitMode: "even",
          lineItems: [],
          shares: [
            { participantId: 1, weightType: "amount", weightValue: 1200 },
            { participantId: 2, weightType: "equal", weightValue: 10000 },
          ],
        },
      ],
    );
    // Alice scaled down to the full $10; Bob consumes nothing. Conserves.
    expect(nets.get(1)).toBe(0);
    expect(nets.get(2)).toBe(0);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("itemized shares: an unassigned line item is split across everyone and still sums to zero", () => {
    // item 10 ($20) is shared by both; item 11 ($10) has no shares -> unassigned.
    const nets = computeNetBalances(
      [alice, bob],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 3000,
          splitMode: "itemized",
          lineItems: [
            { id: 10, name: "Shared app", amountCents: 2000, participantIds: [] },
            { id: 11, name: "Unassigned", amountCents: 1000, participantIds: [] },
          ],
          shares: [
            { participantId: 1, lineItemId: 10, weightType: "equal", weightValue: 10000 },
            { participantId: 2, lineItemId: 10, weightType: "equal", weightValue: 10000 },
          ],
        },
      ],
    );
    // item 10: $10 each; item 11: split across all -> $5 each. Payer paid $30.
    expect(nets.get(1)).toBe(3000 - 1500);
    expect(nets.get(2)).toBe(-1500);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("percent shares divide proportionally", () => {
    const nets = computeNetBalances(
      [alice, bob],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 9000,
          splitMode: "even",
          lineItems: [],
          shares: [
            { participantId: 1, weightType: "percent", weightValue: 6000 },
            { participantId: 2, weightType: "percent", weightValue: 4000 },
          ],
        },
      ],
    );
    // Alice paid 9000, consumed 5400 (60%), Bob consumed 3600 (40%)
    expect(nets.get(1)).toBe(3600);
    expect(nets.get(2)).toBe(-3600);
  });

  it("amount shares assign exact cents", () => {
    const nets = computeNetBalances(
      [alice, bob],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 6056,
          splitMode: "even",
          lineItems: [],
          shares: [
            { participantId: 1, weightType: "amount", weightValue: 4000 },
            { participantId: 2, weightType: "amount", weightValue: 2056 },
          ],
        },
      ],
    );
    expect(nets.get(1)).toBe(2056);
    expect(nets.get(2)).toBe(-2056);
  });
});

describe("rounding across a tab", () => {
  const people = [P(1, "Alice"), P(2, "Bob"), P(3, "Carol")];
  type Weights = Partial<Record<number, number>>;

  /** An "as a total" receipt: equal shares for a list, percents for a record. */
  const total = (id: number, totalCents: number, split: number[] | Weights): LedgerExpense => ({
    id,
    payerId: 1,
    taxCents: 0,
    tipCents: 0,
    totalCents,
    splitMode: "even",
    lineItems: [],
    shares: sharesOf(split),
  });
  /** An itemized receipt; whatever the total leaves over is an unlisted gap. */
  const itemized = (
    id: number,
    lines: [cents: number, split: number[] | Weights][],
    extras: { taxCents?: number; tipCents?: number; totalCents?: number } = {},
  ): LedgerExpense => {
    const { taxCents = 0, tipCents = 0 } = extras;
    const linesTotal = lines.reduce((sum, [cents]) => sum + cents, 0);
    return {
      id,
      payerId: 1,
      taxCents,
      tipCents,
      totalCents: extras.totalCents ?? linesTotal + taxCents + tipCents,
      splitMode: "itemized",
      lineItems: lines.map(([amountCents], i) => ({
        id: id * 100 + i,
        name: `Line ${i}`,
        amountCents,
        participantIds: [],
      })),
      shares: lines.flatMap(([, split], i) =>
        sharesOf(split).map((share) => ({ ...share, lineItemId: id * 100 + i })),
      ),
    };
  };
  const sharesOf = (split: number[] | Weights) =>
    Array.isArray(split)
      ? split.map((participantId) => ({
          participantId,
          weightType: "equal" as const,
          weightValue: 10000,
        }))
      : Object.entries(split).map(([id, weight]) => ({
          participantId: Number(id),
          weightType: "percent" as const,
          weightValue: weight!,
        }));
  const consumed = (expenses: LedgerExpense[], on = people) => [
    ...computeConsumption(on, expenses).consumedCents.values(),
  ];

  it("does not pile spare cents up across receipts", () => {
    // 3334/3333/3333, then 4135/4136/4135: Bob is behind and listed before Carol.
    expect(consumed([total(1, 10000, [1, 2, 3]), total(2, 12406, [1, 2, 3])])).toEqual([
      7469, 7469, 7468,
    ]);
  });

  it("carries from line items into tax on one receipt", () => {
    expect(consumed([itemized(1, [[1000, [1, 2, 3]]], { taxCents: 100 })])).toEqual([
      367, 367, 366,
    ]);
  });

  it("splits a discount gap to the nearest cent", () => {
    // -101 over 100/100/200 is -25.25/-25.25/-50.5, so the spare cent is Carol's.
    const lines: [number, number[]][] = [
      [100, [1]],
      [100, [2]],
      [200, [3]],
    ];
    expect(consumed([itemized(1, lines, { totalCents: 299 })])).toEqual([75, 75, 149]);
  });

  it("gives a discount's spare cent to whoever is furthest ahead", () => {
    // Receipt 1 leaves Alice half a cent ahead, so she gets back 2 of the 3.
    // Receipt 3's gap then evens out receipt 2's.
    const discounted = (id: number) =>
      itemized(
        id,
        [
          [100, [1]],
          [100, [2]],
        ],
        { totalCents: 197 },
      );
    const ahead = total(1, 101, [2, 1]);
    expect(consumed([ahead])).toEqual([51, 50, 0]);
    expect(consumed([ahead, discounted(2)])).toEqual([51 + 98, 50 + 99, 0]);
    expect(consumed([discounted(2), discounted(3)])).toEqual([197, 197, 0]);
  });

  it("splits a tab's only receipt as before, ties by tab order", () => {
    expect(consumed([total(1, 1000, [1, 2, 3])])).toEqual([334, 333, 333]);
    expect(consumed([total(1, 1000, [3, 2, 1])])).toEqual([334, 333, 333]);
  });

  it("carries uneven percent weights", () => {
    // Exact 60.6/40.4 each time: 61/40, then 60/41.
    const split = { 1: 6000, 2: 4000 };
    expect(consumed([total(1, 101, split)])).toEqual([61, 40, 0]);
    expect(consumed([total(1, 101, split), total(2, 101, split)])).toEqual([121, 81, 0]);
  });

  it("carries per-unit weights, which don't sum to 100%", () => {
    const units = { 1: 3333, 2: 3333, 3: 3333 };
    expect(
      consumed([
        itemized(1, [
          [1000, units],
          [1000, units],
        ]),
      ]),
    ).toEqual([667, 667, 666]);
  });

  it("evens out over receipts shared by different people", () => {
    // 51/50, then Bob 51 / Carol 50, then Alice 50 / Carol 51.
    expect(consumed([total(1, 101, [1, 2]), total(2, 101, [2, 3]), total(3, 101, [1, 3])])).toEqual(
      [101, 101, 101],
    );
  });

  it("doesn't make a late joiner catch up on earlier spare cents", () => {
    const before = Array.from({ length: 10 }, (_, i) => total(i + 1, 101, [1, 2]));
    const after = [11, 12, 13].map((id) => total(id, 100, [1, 2, 3]));
    expect(consumed([...before, ...after])).toEqual([605, 605, 100]);
  });

  it("keeps true ties exact over a long tab", () => {
    const seven = Array.from({ length: 7 }, (_, i) => P(i + 1, `P${i + 1}`));
    const everyone = seven.map((p) => p.id);
    const expenses = Array.from({ length: 701 }, (_, i) => total(i + 1, 100, everyone));
    // 700 receipts are exactly 10000 each; the last is 15/15/14/14/14/14/14.
    expect(consumed(expenses, seven)).toEqual([10015, 10015, 10014, 10014, 10014, 10014, 10014]);
  });

  it("counts receipts by id, whatever order they arrive in", () => {
    const expenses = [
      total(1, 1000, [1, 2, 3]),
      itemized(2, [[1001, [1, 2]]], { taxCents: 77, tipCents: 101 }),
      total(3, 500, { 1: 5000, 2: 2500, 3: 2500 }),
      itemized(4, [[701, [2, 3]]], { totalCents: 650 }),
    ];
    const inOrder = computeConsumption(people, expenses);
    for (const order of [
      [3, 2, 1, 0],
      [2, 0, 3, 1],
      [1, 3, 0, 2],
    ]) {
      const shuffled = computeConsumption(
        people,
        order.map((i) => expenses[i]),
      );
      expect(shuffled.consumedCents).toEqual(inOrder.consumedCents);
      // Each receipt keeps its own cents, listed in the order it was given.
      expect(shuffled.splits).toEqual(order.map((i) => inOrder.splits[i]));
    }
  });

  it("keeps every cent when a receipt is edited in place", () => {
    // Saving again re-creates the line items and can list the shares differently.
    const tax = { taxCents: 100 };
    const later = total(2, 500, [1, 2, 3]);
    expect(consumed([later, itemized(1, [[1000, [3, 1, 2]]], tax)])).toEqual(
      consumed([itemized(1, [[1000, [1, 2, 3]]], tax), later]),
    );
  });
});

describe("payments in the ledger", () => {
  const alice = P(1, "Alice");
  const bob = P(2, "Bob");

  const evenSplit60: LedgerExpense[] = [
    {
      payerId: 1,
      taxCents: 0,
      tipCents: 0,
      totalCents: 6000,
      splitMode: "even",
      lineItems: [],
      shares: [
        { participantId: 1, weightType: "equal", weightValue: 10000 },
        { participantId: 2, weightType: "equal", weightValue: 10000 },
      ],
    },
  ];

  it("a $30 payment settles the $30 debt so both nets are 0", () => {
    const payments: LedgerPayment[] = [
      { fromParticipantId: 2, toParticipantId: 1, amountCents: 3000 },
    ];
    const nets = computeNetBalances([alice, bob], evenSplit60, undefined, payments);
    expect(nets.get(1)).toBe(0);
    expect(nets.get(2)).toBe(0);
  });

  it("partial payment reduces the debt", () => {
    const payments: LedgerPayment[] = [
      { fromParticipantId: 2, toParticipantId: 1, amountCents: 2000 },
    ];
    const nets = computeNetBalances([alice, bob], evenSplit60, undefined, payments);
    expect(nets.get(1)).toBe(1000);
    expect(nets.get(2)).toBe(-1000);
  });

  it("overpayment flips the direction of the debt", () => {
    const payments: LedgerPayment[] = [
      { fromParticipantId: 2, toParticipantId: 1, amountCents: 5000 },
    ];
    const nets = computeNetBalances([alice, bob], evenSplit60, undefined, payments);
    expect(nets.get(1)).toBe(-2000);
    expect(nets.get(2)).toBe(2000);
  });

  it("removing a payment reverses its effect on net balances", () => {
    const paymentsBefore: LedgerPayment[] = [
      { fromParticipantId: 2, toParticipantId: 1, amountCents: 3000 },
    ];
    const netsBefore = computeNetBalances([alice, bob], evenSplit60, undefined, paymentsBefore);
    expect(netsBefore.get(1)).toBe(0);

    const netsAfterDelete = computeNetBalances([alice, bob], evenSplit60, undefined, []);
    expect(netsAfterDelete.get(1)).toBe(3000);
    expect(netsAfterDelete.get(2)).toBe(-3000);
  });

  it("balances still sum to zero when payments are present", () => {
    const payments: LedgerPayment[] = [
      { fromParticipantId: 2, toParticipantId: 1, amountCents: 1500 },
    ];
    const nets = computeNetBalances([alice, bob], evenSplit60, undefined, payments);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });
});

describe("simplifyDebts", () => {
  it("cancels a chain: A owes B $10, B owes C $10 -> A pays C $10 only", () => {
    const transfers = simplifyDebts(
      new Map([
        [1, -1000],
        [2, 0],
        [3, 1000],
      ]),
    );
    expect(transfers).toEqual([{ fromId: 1, toId: 3, amountCents: 1000 }]);
  });

  it("multiple debters pay the creditor directly; creditor owes nothing", () => {
    const transfers = simplifyDebts(
      new Map([
        [1, -1000],
        [2, 3000],
        [3, -1500],
        [4, -500],
      ]),
    );
    expect(transfers).toHaveLength(3);
    expect(transfers.every((t) => t.toId === 2)).toBe(true);
    const totals = new Map<number, number>();
    for (const t of transfers) {
      totals.set(t.fromId, (totals.get(t.fromId) ?? 0) - t.amountCents);
      totals.set(t.toId, (totals.get(t.toId) ?? 0) + t.amountCents);
    }
    expect(totals.get(1)).toBe(-1000);
    expect(totals.get(3)).toBe(-1500);
    expect(totals.get(4)).toBe(-500);
  });

  it("settled event produces no transfers", () => {
    expect(simplifyDebts(new Map([[1, 0]]))).toEqual([]);
  });

  it("transfers settle all debts exactly", () => {
    const nets = new Map([
      [1, -3333],
      [2, -3333],
      [3, -3334],
      [4, 10000],
    ]);
    const transfers = simplifyDebts(nets);
    expect(transfers.length).toBeLessThanOrEqual(3);
    const settled = new Map(nets);
    for (const t of transfers) {
      settled.set(t.fromId, settled.get(t.fromId)! + t.amountCents);
      settled.set(t.toId, settled.get(t.toId)! - t.amountCents);
    }
    for (const v of settled.values()) expect(v).toBe(0);
  });
});

describe("mixed weight types", () => {
  const alice = P(1, "Alice");
  const bob = P(2, "Bob");
  const carol = P(3, "Carol");

  it("amount + percent: exact amounts first, remainder proportional", () => {
    // Total 10000 cents. Carol gets $40 (4000 cents exact), Alice 60%, Bob 40% of remainder
    const nets = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 10000,
          splitMode: "even",
          lineItems: [],
          shares: [
            { participantId: 3, weightType: "amount", weightValue: 4000 },
            { participantId: 1, weightType: "percent", weightValue: 6000 },
            { participantId: 2, weightType: "percent", weightValue: 4000 },
          ],
        },
      ],
    );
    // Alice paid 10000, consumed: 3600 (60% of 6000 remainder)
    // Bob consumed: 2400 (40% of 6000 remainder)
    // Carol consumed: 4000 (exact)
    expect(nets.get(1)).toBe(10000 - 3600);
    expect(nets.get(2)).toBe(-2400);
    expect(nets.get(3)).toBe(-4000);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("mixed weights sum to total consumed", () => {
    const nets = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 9000,
          splitMode: "even",
          lineItems: [],
          shares: [
            { participantId: 1, weightType: "equal", weightValue: 10000 },
            { participantId: 2, weightType: "percent", weightValue: 5000 },
            { participantId: 3, weightType: "amount", weightValue: 3000 },
          ],
        },
      ],
    );
    // Carol gets 3000 exact, Alice gets 2/3 of remaining 6000 = 4000, Bob gets 1/3 = 2000
    expect(nets.get(1)).toBe(9000 - 4000);
    expect(nets.get(2)).toBe(-2000);
    expect(nets.get(3)).toBe(-3000);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });
});

describe("live group resolution", () => {
  const alice = P(1, "Alice");
  const bob = P(2, "Bob");
  const carol = P(3, "Carol");

  it("group reference resolves to current members at compute time", () => {
    const groupMembers = new Map<number, number[]>([[100, [1, 2]]]); // Group 100 = Alice, Bob
    const lookup = (gid: number) => groupMembers.get(gid) ?? [];

    const nets = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 9000,
          splitMode: "even",
          lineItems: [],
          shares: [{ groupId: 100, weightType: "equal", weightValue: 10000 }],
        },
      ],
      lookup,
    );
    // Group 100 = Alice + Bob. Each gets 4500.
    expect(nets.get(1)).toBe(4500);
    expect(nets.get(2)).toBe(-4500);
    expect(nets.get(3)).toBe(0);
  });

  it("adding member to group updates past balances", () => {
    // First compute with Alice+Bob in group
    const groupBefore = new Map<number, number[]>([[100, [1, 2]]]);
    const lookupBefore = (gid: number) => groupBefore.get(gid) ?? [];
    const netsBefore = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 9000,
          splitMode: "even",
          lineItems: [],
          shares: [{ groupId: 100, weightType: "equal", weightValue: 10000 }],
        },
      ],
      lookupBefore,
    );
    expect(netsBefore.get(1)).toBe(4500);
    expect(netsBefore.get(2)).toBe(-4500);
    expect(netsBefore.get(3)).toBe(0);

    // Now add Carol to group
    const groupAfter = new Map<number, number[]>([[100, [1, 2, 3]]]);
    const lookupAfter = (gid: number) => groupAfter.get(gid) ?? [];
    const netsAfter = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 9000,
          splitMode: "even",
          lineItems: [],
          shares: [{ groupId: 100, weightType: "equal", weightValue: 10000 }],
        },
      ],
      lookupAfter,
    );
    // Each of 3 people gets 3000
    expect(netsAfter.get(1)).toBe(6000);
    expect(netsAfter.get(2)).toBe(-3000);
    expect(netsAfter.get(3)).toBe(-3000);
    expect([...netsAfter.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("group that resolves to nobody consumes nothing — money stays unallocated (C31)", () => {
    // A share row exists but points at a group with no resolvable members.
    // Previously this silently charged everyone an even split.
    const lookup = () => [];
    const nets = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 9000,
          splitMode: "even",
          lineItems: [],
          shares: [{ groupId: 100, weightType: "equal", weightValue: 10000 }],
        },
      ],
      lookup,
    );
    // Payer keeps the full $90; nobody else is charged.
    expect(nets.get(1)).toBe(9000);
    expect(nets.get(2)).toBe(0);
    expect(nets.get(3)).toBe(0);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(9000);
  });

  it("itemized line item whose shares resolve to nobody stays unallocated (C31)", () => {
    // Mirrors the empty-shares test above (unassigned item splits equally), but
    // here the item HAS a share row that resolves to nobody — so nothing is
    // consumed instead of charging everyone.
    const lookup = () => [];
    const nets = computeNetBalances(
      [alice, bob],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 3000,
          splitMode: "itemized",
          lineItems: [{ id: 10, name: "Stale group item", amountCents: 3000, participantIds: [] }],
          shares: [{ groupId: 100, lineItemId: 10, weightType: "equal", weightValue: 10000 }],
        },
      ],
      lookup,
    );
    expect(nets.get(1)).toBe(3000);
    expect(nets.get(2)).toBe(0);
  });

  it("empty shares still fall back to an even split, unlike C31 (C1)", () => {
    // Same shape as the C31 test but with no share rows at all: the money must
    // still be consumed, so it splits across everyone.
    const nets = computeNetBalances(
      [alice, bob, carol],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 9000,
          splitMode: "even",
          lineItems: [],
          shares: [],
        },
      ],
    );
    expect(nets.get(1)).toBe(6000);
    expect(nets.get(2)).toBe(-3000);
    expect(nets.get(3)).toBe(-3000);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });
});

describe("computeParticipantBreakdown parity", () => {
  const alice = P(1, "Alice");
  const bob = P(2, "Bob");
  const carol = P(3, "Carol");

  it("breakdown totals reconcile with computeConsumption for weighted shares", () => {
    const expenses: LedgerExpense[] = [
      {
        payerId: 1,
        taxCents: 500,
        tipCents: 300,
        totalCents: 9800,
        splitMode: "even",
        lineItems: [],
        shares: [
          { participantId: 1, weightType: "percent", weightValue: 6000 },
          { participantId: 2, weightType: "percent", weightValue: 4000 },
        ],
      },
    ];

    const nets = computeNetBalances([alice, bob, carol], expenses);
    const bAlice = computeParticipantBreakdown([alice, bob, carol], expenses, 1);
    const bBob = computeParticipantBreakdown([alice, bob, carol], expenses, 2);
    const bCarol = computeParticipantBreakdown([alice, bob, carol], expenses, 3);

    // Breakdown net should equal net balance
    expect(bAlice.netCents).toBe(nets.get(1));
    expect(bBob.netCents).toBe(nets.get(2));
    expect(bCarol.netCents).toBe(nets.get(3));

    // Totals should sum to zero
    expect(bAlice.totalConsumedCents + bBob.totalConsumedCents + bCarol.totalConsumedCents).toBe(
      9800,
    );
  });

  it("breakdown totals reconcile for itemized mode", () => {
    const expenses: LedgerExpense[] = [
      {
        payerId: 1,
        taxCents: 200,
        tipCents: 100,
        totalCents: 3300,
        splitMode: "itemized",
        lineItems: [{ name: "Food", amountCents: 3000, participantIds: [1, 2] }],
      },
    ];

    const nets = computeNetBalances([alice, bob, carol], expenses);
    const bAlice = computeParticipantBreakdown([alice, bob, carol], expenses, 1);
    const bBob = computeParticipantBreakdown([alice, bob, carol], expenses, 2);

    expect(bAlice.netCents).toBe(nets.get(1));
    expect(bBob.netCents).toBe(nets.get(2));
  });

  it("extras shares are the exact allocation, not float ratios, so parts sum to total (C5)", () => {
    // Uneven subtotals plus a tax that largest-remainder rounds up for Alice:
    // float-ratio rounding gives her 548, the exact allocator 549.
    const expenses: LedgerExpense[] = [
      {
        payerId: 1,
        taxCents: 1234,
        tipCents: 0,
        totalCents: 11234,
        splitMode: "itemized",
        lineItems: [
          { id: 10, name: "A", amountCents: 4444, participantIds: [1] },
          { id: 11, name: "B", amountCents: 3333, participantIds: [2] },
          { id: 12, name: "C", amountCents: 2223, participantIds: [3] },
        ],
        shares: [
          { participantId: 1, lineItemId: 10, weightType: "equal", weightValue: 10000 },
          { participantId: 2, lineItemId: 11, weightType: "equal", weightValue: 10000 },
          { participantId: 3, lineItemId: 12, weightType: "equal", weightValue: 10000 },
        ],
      },
    ];

    const bAlice = computeParticipantBreakdown([alice, bob, carol], expenses, 1);
    const itemSum = bAlice.items.reduce((s, i) => s + i.shareCents, 0);
    expect(bAlice.taxShareCents).toBe(549);
    expect(
      itemSum + bAlice.taxShareCents + bAlice.tipShareCents + bAlice.otherExtrasShareCents,
    ).toBe(bAlice.totalConsumedCents);
  });

  it("payments section lists sent + received for the participant and reconciles with net", () => {
    const expenses: LedgerExpense[] = [
      {
        payerId: 1,
        taxCents: 0,
        tipCents: 0,
        totalCents: 6000,
        splitMode: "even",
        lineItems: [],
        shares: [
          { participantId: 1, weightType: "equal", weightValue: 10000 },
          { participantId: 2, weightType: "equal", weightValue: 10000 },
        ],
      },
    ];
    const payments: LedgerPayment[] = [
      { fromParticipantId: 2, toParticipantId: 1, amountCents: 1000, note: "cash" },
      { fromParticipantId: 2, toParticipantId: 1, amountCents: 500, note: null },
    ];
    const bAlice = computeParticipantBreakdown(
      [alice, bob, carol],
      expenses,
      1,
      undefined,
      undefined,
      payments,
    );
    const bBob = computeParticipantBreakdown(
      [alice, bob, carol],
      expenses,
      2,
      undefined,
      undefined,
      payments,
    );
    expect(bAlice.paymentsReceived.map((p) => p.amountCents)).toEqual([1000, 500]);
    expect(bAlice.paymentsSent).toEqual([]);
    expect(bAlice.totalPaymentsReceivedCents).toBe(1500);
    expect(bBob.paymentsSent.map((p) => p.amountCents)).toEqual([1000, 500]);
    expect(bBob.totalPaymentsSentCents).toBe(1500);
    // Reconcile: paid − consumed + sent − received
    expect(bAlice.netCents).toBe(
      bAlice.totalPaidCents -
        bAlice.totalConsumedCents +
        bAlice.totalPaymentsSentCents -
        bAlice.totalPaymentsReceivedCents,
    );
  });

  it("even-mode breakdown no longer double-counts tax/tip (C5)", () => {
    const expenses: LedgerExpense[] = [
      {
        payerId: 1,
        taxCents: 500,
        tipCents: 300,
        totalCents: 9800,
        splitMode: "even",
        lineItems: [],
        shares: [
          { participantId: 1, weightType: "percent", weightValue: 6000 },
          { participantId: 2, weightType: "percent", weightValue: 4000 },
        ],
      },
    ];

    const bAlice = computeParticipantBreakdown([alice, bob, carol], expenses, 1);
    const itemSum = bAlice.items.reduce((s, i) => s + i.shareCents, 0);
    // The whole 60% share is a single "Split" row; tax/tip are folded into it.
    expect(itemSum).toBe(bAlice.totalConsumedCents);
    expect(
      itemSum + bAlice.taxShareCents + bAlice.tipShareCents + bAlice.otherExtrasShareCents,
    ).toBe(bAlice.totalConsumedCents);
  });
});

describe("directTransfers", () => {
  const A = P(1, "A");
  const B = P(2, "B");
  const C = P(3, "C");
  const people = [A, B, C];

  /** An "as a total" receipt split equally among `consumers`, in that order. */
  const evenExpense = (
    payerId: number,
    totalCents: number,
    consumers: number[],
  ): LedgerExpense => ({
    payerId,
    taxCents: 0,
    tipCents: 0,
    totalCents,
    splitMode: "even",
    lineItems: [],
    shares: consumers.map((participantId) => ({
      participantId,
      weightType: "equal",
      weightValue: 1,
    })),
  });
  const pay = (from: number, to: number, amountCents: number): LedgerPayment => ({
    fromParticipantId: from,
    toParticipantId: to,
    amountCents,
  });

  it("does not collapse a chain through a third participant", () => {
    const expenses = [evenExpense(2, 1000, [1]), evenExpense(3, 1000, [2])];
    expect(directTransfers(people, expenses)).toEqual([
      { fromId: 1, toId: 2, amountCents: 1000 },
      { fromId: 2, toId: 3, amountCents: 1000 },
    ]);
    // Simplified mode collapses the same chain into one transfer.
    expect(simplifyDebts(computeNetBalances(people, expenses))).toEqual([
      { fromId: 1, toId: 3, amountCents: 1000 },
    ]);
  });

  it("nets mutual debts within a pair: $10.00 vs $4.00 becomes A pays B $6.00", () => {
    const expenses = [evenExpense(2, 1000, [1]), evenExpense(1, 400, [2])];
    expect(directTransfers(people, expenses)).toEqual([{ fromId: 1, toId: 2, amountCents: 600 }]);
  });

  it("keeps the rounding remainder with the consumer who got it", () => {
    // B pays $10.00 split equally among A, B, C: shares 334 / 333 / 333.
    const expenses = [evenExpense(2, 1000, [1, 2, 3])];
    expect(directTransfers(people, expenses)).toEqual([
      { fromId: 1, toId: 2, amountCents: 334 },
      { fromId: 3, toId: 2, amountCents: 333 },
    ]);
    expect(computeNetBalances(people, expenses).get(2)).toBe(667);
  });

  it("a payment reduces the debt between its two parties", () => {
    const expenses = [evenExpense(2, 1000, [1])];
    expect(directTransfers(people, expenses, undefined, [pay(1, 2, 400)])).toEqual([
      { fromId: 1, toId: 2, amountCents: 600 },
    ]);
  });

  it("a payment to someone not owed directly makes them owe it back", () => {
    expect(directTransfers(people, [], undefined, [pay(1, 3, 500)])).toEqual([
      { fromId: 3, toId: 1, amountCents: 500 },
    ]);
  });

  it("returns no transfers when everything is settled", () => {
    const expenses = [evenExpense(2, 1000, [1])];
    expect(directTransfers(people, [])).toEqual([]);
    expect(directTransfers(people, expenses, undefined, [pay(1, 2, 1000)])).toEqual([]);
    // Paying only for yourself creates no debt.
    expect(directTransfers(people, [evenExpense(1, 1000, [1])])).toEqual([]);
  });

  it("shows all settled after paying the simplified suggestion, not a loop", () => {
    // B paid for A, C paid for B; simplified mode suggested A pays C, and A did.
    const expenses = [evenExpense(2, 1000, [1]), evenExpense(3, 1000, [2])];
    const payments = [pay(1, 3, 1000)];
    expect([...computeNetBalances(people, expenses, undefined, payments).values()]).toEqual([
      0, 0, 0,
    ]);
    expect(directTransfers(people, expenses, undefined, payments)).toEqual([]);
  });

  it("reduces a partial loop by its smallest debt", () => {
    // After pair netting: A owes B 1000, B owes C 600, C owes A 400.
    const expenses = [
      evenExpense(2, 1000, [1]),
      evenExpense(3, 600, [2]),
      evenExpense(1, 400, [3]),
    ];
    expect(directTransfers(people, expenses)).toEqual([
      { fromId: 1, toId: 2, amountCents: 600 },
      { fromId: 2, toId: 3, amountCents: 200 },
    ]);
  });

  it("reconciles with computeNetBalances to the cent, in both modes", () => {
    const D = P(4, "D");
    const all = [A, B, C, D];
    const groups = new Map([[10, [2, 3]]]);
    const lookup = (id: number) => groups.get(id) ?? [];
    const expenses: LedgerExpense[] = [
      // Itemized with tax, tip, and an unassigned item (falls back to everyone).
      {
        payerId: 1,
        taxCents: 133,
        tipCents: 250,
        totalCents: 1000 + 701 + 333 + 133 + 250,
        splitMode: "itemized",
        lineItems: [
          { id: 1, name: "Pizza", amountCents: 1000, participantIds: [] },
          { id: 2, name: "Wings", amountCents: 701, participantIds: [] },
          { id: 3, name: "Fries", amountCents: 333, participantIds: [] },
        ],
        shares: [
          { participantId: 1, lineItemId: 1, weightType: "equal", weightValue: 1 },
          { participantId: 2, lineItemId: 1, weightType: "equal", weightValue: 1 },
          { participantId: 3, lineItemId: 1, weightType: "equal", weightValue: 1 },
          { groupId: 10, lineItemId: 2, weightType: "equal", weightValue: 1 },
        ],
      },
      // As a total with custom percent weights.
      {
        payerId: 3,
        taxCents: 0,
        tipCents: 0,
        totalCents: 2501,
        splitMode: "even",
        lineItems: [],
        shares: [
          { participantId: 1, weightType: "percent", weightValue: 5000 },
          { participantId: 2, weightType: "percent", weightValue: 3000 },
          { participantId: 4, weightType: "percent", weightValue: 2000 },
        ],
      },
      evenExpense(4, 999, [1, 2, 3, 4]),
    ];
    const payments = [pay(2, 1, 300), pay(4, 2, 125)];

    const nets = computeNetBalances(all, expenses, lookup, payments);
    const sumOf = (transfers: { fromId: number; toId: number; amountCents: number }[]) => {
      const flow = new Map(all.map((p) => [p.id, 0]));
      for (const t of transfers) {
        flow.set(t.toId, flow.get(t.toId)! + t.amountCents);
        flow.set(t.fromId, flow.get(t.fromId)! - t.amountCents);
      }
      return flow;
    };

    const direct = directTransfers(all, expenses, lookup, payments);
    expect(direct.every((t) => Number.isInteger(t.amountCents) && t.amountCents > 0)).toBe(true);
    expect(sumOf(direct)).toEqual(nets);
    expect(sumOf(simplifyDebts(nets))).toEqual(nets);

    const consumption = computeConsumption(all, expenses, lookup);
    expect(computeNetBalances(all, expenses, lookup, payments, consumption)).toEqual(nets);
    expect(directTransfers(all, expenses, lookup, payments, consumption)).toEqual(direct);
    for (const { id } of all) {
      const b = computeParticipantBreakdown(all, expenses, id, lookup, consumption, payments);
      const lines = b.items.reduce((sum, item) => sum + item.shareCents, 0);
      expect(lines + b.taxShareCents + b.tipShareCents + b.otherExtrasShareCents).toBe(
        consumption.consumedCents.get(id),
      );
      expect(b.netCents).toBe(nets.get(id));
    }
  });
});

describe("totalSplitParticipantIds", () => {
  const base: LedgerExpense = {
    payerId: 1,
    taxCents: 0,
    tipCents: 0,
    totalCents: 900,
    splitMode: "even",
    lineItems: [],
  };
  const lookup = (groupId: number) => (groupId === 50 ? [2, 3] : []);

  it("is everyone when a total has no total-level shares", () => {
    expect(totalSplitParticipantIds(base, [1, 2, 3, 4], lookup)).toEqual([1, 2, 3, 4]);
  });

  it("resolves explicit people and group members in participant order", () => {
    const expense: LedgerExpense = {
      ...base,
      shares: [
        { participantId: 4, weightType: "equal", weightValue: 1 },
        { groupId: 50, weightType: "equal", weightValue: 1 },
        { lineItemId: 9, participantId: 1, weightType: "equal", weightValue: 1 },
      ],
    };
    expect(totalSplitParticipantIds(expense, [1, 2, 3, 4], lookup)).toEqual([2, 3, 4]);
  });

  it("is empty for itemized receipts, which show their items instead", () => {
    expect(totalSplitParticipantIds({ ...base, splitMode: "itemized" }, [1, 2], lookup)).toEqual(
      [],
    );
  });
});
