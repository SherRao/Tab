import { describe, expect, it } from "vitest";
import { buildDashboard, type DashboardParticipant, type DashboardTab } from "../dashboard";
import type { DashboardFilter } from "../dashboard-filter";

const VIEWER = 9001;
const SAM = 9002;
const ALEX = 9003;

const ALL: DashboardFilter = { kind: "all" };
const range = (from: string | null, to: string | null): DashboardFilter => ({
  kind: "range",
  from,
  to,
});

let nextId = 70001;

/** Someone on a tab: an account when `userId` is given, else a guest or invitee. */
function person(name: string, userId: number | null = null, username = `${name}_u`) {
  return {
    id: nextId++,
    name: userId == null ? name : `${name} on the tab`,
    userId,
    displayName: userId == null ? null : name,
    username: userId == null ? null : username,
    avatar: null,
  } satisfies DashboardParticipant;
}

const viewer = () => person("Vee", VIEWER);

interface ReceiptInput {
  payer: DashboardParticipant;
  totalCents: number;
  /** The purchase day. */
  on?: string;
  enteredAt?: string;
}

interface PaymentInput {
  from: DashboardParticipant;
  to: DashboardParticipant;
  cents: number;
  at?: string;
  id?: number;
}

/** A tab whose receipts are each split evenly between everyone, entered in the order given. */
function makeTab(
  participants: DashboardParticipant[],
  {
    receipts = [],
    payments = [],
    createdAt = "2026-12-01T12:00:00Z",
    ...rest
  }: Partial<Pick<DashboardTab, "name" | "startsOn" | "currency" | "draft" | "settled">> & {
    receipts?: ReceiptInput[];
    payments?: PaymentInput[];
    createdAt?: string;
  } = {},
): DashboardTab {
  const id = nextId++;
  return {
    id,
    name: `Tab ${id}`,
    shareToken: `token-${id}`,
    createdAt: new Date(createdAt),
    startsOn: null,
    endsOn: null,
    currency: "CAD",
    draft: false,
    settled: false,
    ...rest,
    participants,
    groups: [],
    expenses: receipts.map(({ payer, totalCents, on, enteredAt = "2026-12-05T12:00:00Z" }) => ({
      expense: {
        id: nextId++,
        eventId: id,
        payerId: payer.id,
        description: null,
        taxCents: 0,
        tipCents: 0,
        totalCents,
        splitMode: "even" as const,
        occurredOn: on ?? null,
        occurredTime: null,
        createdAt: new Date(enteredAt),
      },
      items: [],
      shares: [],
    })),
    payments: payments.map(({ from, to, cents, at = "2026-12-05T12:00:00Z", id: paymentId }) => ({
      id: paymentId ?? nextId++,
      eventId: id,
      fromParticipantId: from.id,
      toParticipantId: to.id,
      amountCents: cents,
      note: null,
      createdAt: new Date(at),
      recordedByUserId: null,
      recordedByName: null,
    })),
  };
}

const build = (tabs: DashboardTab[], filter: DashboardFilter = ALL, defaultCurrency = "CAD") =>
  buildDashboard({ tabs, viewerUserId: VIEWER, defaultCurrency, filter });

/** A tab where only the viewer spent, so their share is the whole amount. */
const solo = (cents: number, rest: Parameters<typeof makeTab>[1] & { on?: string } = {}) => {
  const me = viewer();
  const { on, ...tab } = rest;
  return makeTab([me], { ...tab, receipts: [{ payer: me, totalCents: cents, on }] });
};

/** A tab where the viewer owes Sam `cents`. */
const owing = (cents: number, rest: Parameters<typeof makeTab>[1] = {}) => {
  const sam = person("Sam", SAM);
  return makeTab([viewer(), sam], { ...rest, receipts: [{ payer: sam, totalCents: cents * 2 }] });
};

/** A 1000-cent receipt split 334 / 333 / 333, the viewer first. */
const threeWay = (viewerPays: boolean, rest: Parameters<typeof makeTab>[1] = {}) => {
  const people = [viewer(), person("Sam", SAM), person("Gus")];
  return makeTab(people, {
    ...rest,
    receipts: [{ payer: people[viewerPays ? 0 : 1], totalCents: 1000 }],
  });
};

describe("net position", () => {
  it("adds what's owed and what's owing apart, tab by tab", () => {
    expect(build([threeWay(true), threeWay(false)]).net).toEqual([
      { currency: "CAD", owedToViewerCents: 666, viewerOwesCents: 334 },
    ]);
  });

  it("shows a zero side beside one that isn't", () => {
    expect(build([threeWay(false)]).net).toEqual([
      { currency: "CAD", owedToViewerCents: 0, viewerOwesCents: 334 },
    ]);
  });

  it("counts settled tabs and leaves drafts out", () => {
    expect(build([owing(500, { settled: true }), owing(70, { draft: true })]).net).toEqual([
      { currency: "CAD", owedToViewerCents: 0, viewerOwesCents: 500 },
    ]);
    expect(build([owing(500, { draft: true })]).net).toEqual([]);
  });

  it("counts payments", () => {
    const tab = owing(500);
    const [me, sam] = tab.participants;
    const paid = makeTab([me, sam], { payments: [{ from: me, to: sam, cents: 200 }] }).payments;
    expect(build([{ ...tab, payments: paid }]).net[0].viewerOwesCents).toBe(300);
  });

  it("keeps currencies apart and hides one with nothing outstanding", () => {
    const { net } = build([owing(500), solo(900, { currency: "USD" })]);
    expect(net).toEqual([{ currency: "CAD", owedToViewerCents: 0, viewerOwesCents: 500 }]);
  });

  it("puts the default currency first, then goes by code", () => {
    const tabs = ["EUR", "USD", "CAD"].map((currency) => owing(100, { currency }));
    const codes = (defaultCurrency: string) =>
      build(tabs, ALL, defaultCurrency).net.map((n) => n.currency);
    expect(codes("USD")).toEqual(["USD", "CAD", "EUR"]);
    expect(codes("GBP")).toEqual(["CAD", "EUR", "USD"]);
  });

  it("ignores the filter", () => {
    const recent = Array.from({ length: 5 }, () => solo(100, { startsOn: "2026-12-10" }));
    const tabs = [owing(500, { startsOn: "2026-01-01" }), ...recent];
    for (const filter of [{ kind: "last", count: 5 } as const, range("2020-01-01", "2020-01-02")]) {
      expect(build(tabs, filter).net).toEqual([
        { currency: "CAD", owedToViewerCents: 0, viewerOwesCents: 500 },
      ]);
    }
  });

  it("is all an invalid filter returns", () => {
    const invalid = { kind: "invalid", reason: "reversed", from: "b", to: "a" } as const;
    expect(build([owing(500)], invalid)).toEqual({
      net: [{ currency: "CAD", owedToViewerCents: 0, viewerOwesCents: 500 }],
      sections: null,
    });
  });
});

const spendingOf = (tabs: DashboardTab[], filter: DashboardFilter = ALL) =>
  build(tabs, filter).sections!.spending;

describe("tabs covered", () => {
  it("takes the last 5 by start day, or by creation day without one", () => {
    const created = (day: string) => `${day}T12:00:00Z`;
    const tabs = [
      solo(1, { name: "old trip", startsOn: "2025-12-01", createdAt: created("2026-12-20") }),
      solo(1, { name: "undated", createdAt: created("2026-11-15") }),
      solo(1, { name: "nov 20", startsOn: "2026-11-20", createdAt: created("2026-01-01") }),
      solo(1, { name: "nov 10", startsOn: "2026-11-10", currency: "USD" }),
      solo(1, {
        name: "same day, first",
        startsOn: "2026-11-01",
        createdAt: created("2026-10-01"),
      }),
      solo(1, {
        name: "same day, later",
        startsOn: "2026-11-01",
        createdAt: created("2026-10-02"),
      }),
    ];
    const names = (filter: DashboardFilter) =>
      Object.fromEntries(
        spendingOf(tabs, filter).map((s) => [s.currency, s.tabs.map((t) => t.name)]),
      );
    expect(names({ kind: "last", count: 5 })).toEqual({
      CAD: ["nov 20", "undated", "same day, later", "same day, first"],
      USD: ["nov 10"],
    });
    expect(names({ kind: "last", count: 10 }).CAD).toContain("old trip");
  });
});

describe("spending", () => {
  /** November entered first (334 for the viewer), then December (333). */
  const twoReceipts = () => {
    const people = [viewer(), person("Sam", SAM), person("Gus")];
    return makeTab(people, {
      name: "Cabin",
      receipts: [
        { payer: people[0], totalCents: 1000, on: "2026-11-30" },
        { payer: people[1], totalCents: 1000, on: "2026-12-01" },
      ],
    });
  };
  const monthly = (tabs: DashboardTab[], filter: DashboardFilter = ALL) =>
    spendingOf(tabs, filter).flatMap((s) => s.months.map((m) => [m.month, m.cents]));

  it("uses the tab's own rounding, whatever the filter", () => {
    const tab = twoReceipts();
    expect(monthly([tab])).toEqual([
      ["2026-12", 333],
      ["2026-11", 334],
    ]);
    expect(spendingOf([tab])[0].tabs.map((t) => t.cents)).toEqual([667]);
    const december = range("2026-12-01", "2026-12-31");
    expect(monthly([tab], december)).toEqual([["2026-12", 333]]);
    expect(spendingOf([tab], december)[0].tabs.map((t) => t.cents)).toEqual([333]);
  });

  it("includes both end days of a range, and either end can be open", () => {
    const tab = twoReceipts();
    expect(monthly([tab], range("2026-11-30", "2026-11-30"))).toEqual([["2026-11", 334]]);
    expect(monthly([tab], range(null, "2026-11-30"))).toEqual([["2026-11", 334]]);
    expect(monthly([tab], range("2026-12-01", null))).toEqual([["2026-12", 333]]);
    expect(spendingOf([tab], range("2026-12-02", null))).toEqual([]);
  });

  it("dates an undated receipt by the UTC day it was entered", () => {
    const me = viewer();
    const receipt = (enteredAt: string, totalCents: number) => ({
      payer: me,
      totalCents,
      enteredAt,
    });
    const tab = makeTab([me], {
      receipts: [receipt("2026-11-30T23:30:00Z", 10), receipt("2026-12-01T00:30:00Z", 20)],
    });
    expect(monthly([tab])).toEqual([
      ["2026-12", 20],
      ["2026-11", 10],
    ]);
    expect(monthly([tab], range("2026-12-01", null))).toEqual([["2026-12", 20]]);
  });

  it("keeps a year's months apart from another's and leaves empty months out", () => {
    expect(monthly([solo(5, { on: "2025-12-31" }), solo(7, { on: "2026-12-01" })])).toEqual([
      ["2026-12", 7],
      ["2025-12", 5],
    ]);
  });

  it("includes drafts and settled tabs, and keeps whole yen whole", () => {
    const tabs = [
      solo(500, { draft: true }),
      solo(40, { settled: true }),
      solo(1000, { currency: "JPY" }),
    ];
    expect(spendingOf(tabs).map((s) => [s.currency, s.tabs.map((t) => t.cents)])).toEqual([
      ["CAD", [40, 500]],
      ["JPY", [1000]],
    ]);
  });

  it("leaves out a tab the viewer had no share of", () => {
    const sam = person("Sam", SAM);
    const tab = makeTab([viewer(), sam], { receipts: [{ payer: sam, totalCents: 100 }] });
    const [{ expense }] = tab.expenses;
    const share = {
      id: nextId++,
      expenseId: expense.id,
      participantId: sam.id,
      groupId: null,
      lineItemId: null,
      weightType: "equal" as const,
      weightValue: 1,
      quantity: null,
      createdAt: expense.createdAt,
    };
    expect(spendingOf([{ ...tab, expenses: [{ expense, items: [], shares: [share] }] }])).toEqual(
      [],
    );
  });

  it("splits a month by the five biggest tabs, then Other", () => {
    // Created on later and later days, so G is the most recent.
    const amounts = { A: 300, B: 700, C: 100, D: 500, E: 400, F: 200, G: 500 };
    const tabs = Object.entries(amounts).map(([name, cents], i) =>
      solo(cents, { name, on: "2026-12-01", createdAt: `2026-11-1${i}T12:00:00Z` }),
    );
    const earlier = solo(50, { on: "2026-11-01" }).expenses[0].expense;
    const a = tabs[0];
    a.expenses.push({
      expense: { ...earlier, payerId: a.participants[0].id },
      items: [],
      shares: [],
    });

    const [spending] = spendingOf(tabs);
    // D and G tie, and G is more recent; A's November counts toward its rank.
    expect(spending.legend).toEqual(["B", "G", "D", "E", "A"]);
    expect(spending.hasOther).toBe(true);
    expect(spending.months).toEqual([
      {
        month: "2026-12",
        cents: 2700,
        parts: [
          { legendIndex: 0, cents: 700 },
          { legendIndex: 1, cents: 500 },
          { legendIndex: 2, cents: 500 },
          { legendIndex: 3, cents: 400 },
          { legendIndex: 4, cents: 300 },
          { legendIndex: null, cents: 300 },
        ],
      },
      { month: "2026-11", cents: 50, parts: [{ legendIndex: 4, cents: 50 }] },
    ]);
  });

  it("has no Other with five tabs, and parts that add up to the month", () => {
    const tabs = [twoReceipts(), ...[1, 2, 3, 4].map((n) => solo(n, { on: "2026-12-02" }))];
    const [{ hasOther, legend, months }] = spendingOf(tabs);
    expect(hasOther).toBe(false);
    expect(legend).toHaveLength(5);
    expect(months.map((m) => m.parts.map((p) => p.cents))).toEqual([[333, 4, 3, 2, 1], [334]]);
    expect(months.map((m) => m.cents)).toEqual([343, 334]);
  });
});

describe("payments", () => {
  const peopleOf = (tabs: DashboardTab[], filter: DashboardFilter = ALL) =>
    build(tabs, filter).sections!.people.flatMap((group) =>
      group.rows.map(({ person: p, paidViewerCents, viewerPaidCents }) => ({
        name: p.name,
        label: p.username ?? p.tabName,
        paidViewerCents,
        viewerPaidCents,
      })),
    );

  it("merges an account across tabs and keeps each direction, biggest total first", () => {
    const [me1, sam1, alex, me2, sam2, kit] = [
      viewer(),
      person("Sam", SAM),
      person("Alex", ALEX),
      viewer(),
      person("Sam", SAM),
      person("Kit", 9004),
    ];
    const tabs = [
      makeTab([me1, sam1, alex], {
        payments: [
          { from: sam1, to: me1, cents: 1000 },
          { from: me1, to: alex, cents: 1100 },
          { from: alex, to: sam1, cents: 5000 },
        ],
      }),
      makeTab([me2, sam2, kit], {
        draft: true,
        // Kit shares a receipt with the viewer but no payment, so isn't listed.
        receipts: [{ payer: kit, totalCents: 900 }],
        payments: [{ from: me2, to: sam2, cents: 250 }],
      }),
    ];
    expect(peopleOf(tabs)).toEqual([
      { name: "Sam", label: null, paidViewerCents: 1000, viewerPaidCents: 250 },
      { name: "Alex", label: null, paidViewerCents: 0, viewerPaidCents: 1100 },
    ]);
  });

  /** A tab where each of `people` paid the viewer 100. */
  const paidBy = (name: string, ...people: DashboardParticipant[]) => {
    const me = viewer();
    return makeTab([me, ...people], {
      name,
      payments: people.map((from) => ({ from, to: me, cents: 100 })),
    });
  };
  const paid100 = { paidViewerCents: 100, viewerPaidCents: 0 };

  it("orders equal totals by name", () => {
    const tab = paidBy("Trip", person("Zoe"), person("Ann"), person("Mel"));
    expect(peopleOf([tab]).map((p) => p.name)).toEqual(["Ann", "Mel", "Zoe"]);
  });

  it("never merges guests or an unanswered invitation by name", () => {
    // Sam's invitation on the third tab has no account linked yet.
    const tabs = [
      paidBy("Camp", person("Sam")),
      paidBy("Dinner", person("Sam")),
      paidBy("Trip", person("Sam")),
      paidBy("Lunch", person("Sam", SAM)),
    ];
    expect(peopleOf(tabs)).toHaveLength(4);
    expect(peopleOf(tabs)).toEqual(
      expect.arrayContaining(
        ["Camp", "Dinner", "Trip", null].map((label) => ({ name: "Sam", label, ...paid100 })),
      ),
    );
  });

  it("adds usernames only where linked people share a name, in both lists", () => {
    const tab = paidBy(
      "Trip",
      person("Sam", SAM, "sam_one"),
      person("Sam", ALEX, "sam_two"),
      person("Sam"),
      person("Kit", 9004, "kit"),
    );
    const { people, history } = build([tab]).sections!;
    const expected = [null, "sam_one", "sam_two", null];
    const sorted = (names: (string | null)[]) => names.map(String).sort();
    expect(sorted(people[0].rows.map((r) => r.person.username))).toEqual(sorted(expected));
    expect(sorted(history[0].payments.map((p) => p.person.username))).toEqual(sorted(expected));
  });

  it("lists only the viewer's payments, newest first across tabs, by id on a tie", () => {
    const [me1, sam, gus, me2, alex] = [
      viewer(),
      person("Sam", SAM),
      person("Gus"),
      viewer(),
      person("Alex", ALEX),
    ];
    const tabs = [
      makeTab([me1, sam, gus], {
        name: "One",
        settled: true,
        payments: [
          { from: sam, to: me1, cents: 3, at: "2026-12-03T10:00:00Z" },
          { from: sam, to: gus, cents: 99, at: "2026-12-02T12:00:00Z" },
          { from: me1, to: gus, cents: 1, at: "2026-12-01T10:00:00Z", id: 501 },
        ],
      }),
      makeTab([me2, alex], {
        name: "Two",
        draft: true,
        payments: [
          { from: alex, to: me2, cents: 2, at: "2026-12-02T10:00:00Z" },
          { from: alex, to: me2, cents: 4, at: "2026-12-01T10:00:00Z", id: 502 },
        ],
      }),
    ];
    const rows = (filter: DashboardFilter) =>
      build(tabs, filter).sections!.history.flatMap((group) =>
        group.payments.map((p) => [p.tabName, p.person.name, p.sentByViewer, p.amountCents]),
      );
    expect(rows(ALL)).toEqual([
      ["One", "Sam", false, 3],
      ["Two", "Alex", false, 2],
      ["Two", "Alex", false, 4],
      ["One", "Gus", true, 1],
    ]);
    expect(rows(range("2026-12-02", "2026-12-02"))).toEqual([["Two", "Alex", false, 2]]);
  });

  it("keeps a receipt in range when the payment on its tab isn't", () => {
    const [me, sam] = [viewer(), person("Sam", SAM)];
    const tab = makeTab([me, sam], {
      receipts: [{ payer: me, totalCents: 200, on: "2026-11-30" }],
      payments: [{ from: sam, to: me, cents: 100, at: "2026-12-01T00:00:00Z" }],
    });
    const { spending, people, history } = build([tab], range("2026-11-01", "2026-11-30")).sections!;
    expect(spending[0].tabs[0].cents).toBe(100);
    expect([people, history]).toEqual([[], []]);
  });

  it("returns no account id, participant id, or email", () => {
    const [me, sam, guest] = [viewer(), person("Sam", SAM), person("Gus")];
    // `getDashboardTabs` never loads an email; one that slipped in must stay inside.
    const withEmail = { ...guest, email: "gus@example.test" };
    const tab = makeTab([me, sam, withEmail], {
      name: "Trip",
      receipts: [{ payer: sam, totalCents: 900 }],
      payments: [
        { from: sam, to: me, cents: 10 },
        { from: guest, to: me, cents: 20 },
      ],
    });
    const text = JSON.stringify(build([{ ...tab, shareToken: "tok" }]));
    expect(text).toContain("Gus");
    for (const secret of [VIEWER, SAM, me.id, sam.id, guest.id, tab.id, "@"]) {
      expect(text).not.toContain(String(secret));
    }
  });
});
