import { describe, expect, it } from "vitest";
import {
  computeConsumption,
  computeNetBalances,
  computeParticipantBreakdown,
  type LedgerExpense,
  type LedgerShare,
} from "../ledger";

const people = (...names: string[]) => names.map((name, i) => ({ id: i + 1, name }));
const equal = (lineItemId: number | null, ...ids: number[]): LedgerShare[] =>
  ids.map((participantId) => ({
    participantId,
    lineItemId,
    weightType: "equal",
    weightValue: 10000,
  }));

function receipt(
  totalCents: number,
  lines: [cents: number, ...ids: number[]][],
  rest: LedgerShare[],
  extra: Partial<LedgerExpense> = {},
): LedgerExpense {
  return {
    id: 1,
    payerId: 1,
    taxCents: 0,
    tipCents: 0,
    totalCents,
    splitMode: "itemized",
    lineItems: lines.map(([amountCents], i) => ({
      id: 100 + i,
      name: `Line ${i + 1}`,
      amountCents,
      participantIds: [],
    })),
    shares: [...lines.flatMap(([, ...ids], i) => equal(100 + i, ...ids)), ...rest],
    ...extra,
  };
}

const consumed = (tab: { id: number; name: string }[], ...expenses: LedgerExpense[]) => [
  ...computeConsumption(tab, expenses, (g) => (g === 7 ? [2, 3] : [])).consumedCents.values(),
];

describe("a leftover split by its own shares", () => {
  const tab = people("Nausher", "Sam", "Priya", "Jo");
  const wine = receipt(
    12000,
    [
      [4000, 1, 2],
      [2200, 3],
    ],
    equal(null, 1, 2, 3, 4),
  );

  it("splits everything except the wine between everyone", () => {
    expect(consumed(tab, wine)).toEqual([3450, 3450, 3650, 1450]);
  });

  it("lists the leftover in each person's breakdown", () => {
    const jo = computeParticipantBreakdown(tab, [wine], 4);
    expect(jo.items).toEqual([
      expect.objectContaining({
        kind: "everythingElse",
        itemName: null,
        itemAmountCents: 5800,
        shareCents: 1450,
      }),
    ]);
    expect(jo.otherExtrasShareCents).toBe(0);
    expect(jo.totalConsumedCents).toBe(1450);
  });

  it("gives the spare cent of a leftover to the first person on the tab", () => {
    const abc = people("Alice", "Bob", "Carol");
    expect(consumed(abc, receipt(2000, [[1000, 1]], equal(null, 1, 2, 3)))).toEqual([
      1334, 333, 333,
    ]);
  });

  it("splits it between the people it names, or a group's live members", () => {
    const abc = people("Alice", "Bob", "Carol");
    expect(consumed(abc, receipt(3000, [[1000, 1]], equal(null, 2, 3)))).toEqual([
      1000, 1000, 1000,
    ]);
    const group: LedgerShare[] = [{ groupId: 7, weightType: "equal", weightValue: 10000 }];
    expect(consumed(abc, receipt(3000, [[1000, 1]], group))).toEqual([1000, 1000, 1000]);
  });

  it("counts toward the subtotals that tax and tip follow", () => {
    const ab = people("Alice", "Bob");
    const taxed = receipt(6600, [[4000, 1]], equal(null, 2), { taxCents: 600 });
    expect(consumed(ab, taxed)).toEqual([4400, 2200]);
  });

  it("goes after the lines and before tax and tip when spare cents are handed out", () => {
    const abc = people("Alice", "Bob", "Carol");
    // Line 100/3: Alice 34. Leftover 100/3: Bob, now furthest behind, 34. Tax 1
    // over subtotals 67/67/66: Carol is owed the most.
    const split = computeConsumption(abc, [
      receipt(201, [[100, 1, 2, 3]], equal(null, 1, 2, 3), { taxCents: 1 }),
    ]).splits[0];
    expect([...split.lines[0].consumed.values()]).toEqual([34, 33, 33]);
    expect([...split.everythingElseShareCents.values()]).toEqual([33, 34, 33]);
    expect([...split.taxShareCents.values()]).toEqual([0, 0, 1]);
    expect([...split.consumedCents.values()]).toEqual([67, 67, 67]);
  });

  it("charges nobody anything while the leftover is zero or less", () => {
    const ab = people("Alice", "Bob");
    const rest = equal(null, 2);
    expect(consumed(ab, receipt(1000, [[1000, 1]], rest))).toEqual([1000, 0]);
    // A discount still comes back in proportion: 9000 of lines for 8100.
    expect(
      consumed(
        ab,
        receipt(
          8100,
          [
            [6000, 1],
            [3000, 2],
          ],
          rest,
        ),
      ),
    ).toEqual([5400, 2700]);
  });

  it("starts to count once the total is raised", () => {
    const abc = people("Alice", "Bob", "Carol");
    const rest = equal(null, 1, 2);
    expect(consumed(abc, receipt(900, [[900, 1, 2, 3]], rest))).toEqual([300, 300, 300]);
    expect(consumed(abc, receipt(1900, [[900, 1, 2, 3]], rest))).toEqual([800, 800, 300]);
  });
});

describe("a leftover without shares that reach anyone", () => {
  const abc = people("Alice", "Bob", "Carol");

  it("keeps today's order: lines, tax, tip, then the leftover by subtotal", () => {
    // The exact cents an itemized receipt had before leftovers had shares.
    const old = receipt(
      1007,
      [
        [100, 1, 2, 3],
        [501, 1, 2],
      ],
      [],
      { taxCents: 77, tipCents: 101 },
    );
    const split = computeConsumption(abc, [old]).splits[0];
    expect(split.everythingElseShareCents.size).toBe(0);
    expect([...split.otherExtrasShareCents.values()].reduce((a, b) => a + b, 0)).toBe(228);
    const none: LedgerShare[] = [{ groupId: 99, weightType: "equal", weightValue: 10000 }];
    const unresolved = { ...old, shares: [...old.shares!, ...none] };
    expect(consumed(abc, unresolved)).toEqual(consumed(abc, old));
    expect(consumed(abc, old)).toEqual([476, 476, 55]);
  });

  it("always adds up to the total and nets to zero", () => {
    for (let total = 990; total < 1030; total++) {
      for (const rest of [[], equal(null, 2, 3)]) {
        const expense = receipt(
          total,
          [
            [333, 1, 2, 3],
            [250, 3],
          ],
          rest,
          {
            taxCents: 41,
            tipCents: 59,
          },
        );
        expect(consumed(abc, expense).reduce((a, b) => a + b, 0)).toBe(total);
        const nets = [...computeNetBalances(abc, [expense]).values()];
        expect(nets.reduce((a, b) => a + b, 0)).toBe(0);
      }
    }
  });
});

describe("fixed amounts on a line", () => {
  it("come off the line first, and the rest is split equally", () => {
    const expense = receipt(4000, [[4000]], []);
    expense.shares = [
      { participantId: 1, lineItemId: 100, weightType: "amount", weightValue: 1000 },
      ...equal(100, 2, 3),
    ];
    expect(consumed(people("Alice", "Bob", "Carol"), expense)).toEqual([1000, 1500, 1500]);
  });
});
