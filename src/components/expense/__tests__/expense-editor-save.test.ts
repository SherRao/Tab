import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ComponentProps, type ReactNode } from "react";
import ExpenseEditor from "../expense-editor";
import { ShareSummary } from "../share-summary";
import type { EditorItem } from "@/lib/receipt-payload";
import { EVERYONE, setKind, setShareValue, togglePerson } from "@/lib/split-value";

// The editor is called as a plain function so Save can be clicked without a DOM:
// state is its initial value, and every state update is recorded.
const updates = vi.hoisted((): unknown[] => []);
const badInputs = vi.hoisted((): boolean[] => []);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [
    typeof initial === "function" ? initial() : initial,
    (value: unknown) => updates.push(value),
  ],
  // The date field's ref first, then the time field's.
  useRef: () => ({ current: { validity: { badInput: badInputs.shift() ?? false } } }),
  useMemo: (compute: () => unknown) => compute(),
}));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push }),
}));
const saveExpenseAction = vi.hoisted(() => vi.fn());
vi.mock("@/lib/actions", () => ({ saveExpenseAction }));

type Initial = ComponentProps<typeof ExpenseEditor>["initial"];
type ButtonProps = {
  className?: string;
  disabled?: boolean;
  onClick: () => Promise<void>;
  children?: ReactNode;
};

function saveButton(node: ReactNode): ButtonProps | undefined {
  if (Array.isArray(node)) return node.map(saveButton).find(Boolean);
  if (!isValidElement<ButtonProps>(node)) return undefined;
  if (node.type === "button" && node.props.className?.includes("btn-ink")) return node.props;
  return saveButton(node.props.children);
}

let nextId = 1;
function line(amount: string): EditorItem {
  return {
    id: nextId++,
    name: "Dish",
    amount,
    quantity: "",
    split: { ...EVERYONE, who: "chosen", participantIds: [1] },
  };
}

const PEOPLE = [
  { id: 1, name: "Ana", color: 0, avatar: { kind: "initial" as const, letter: "A" } },
  { id: 2, name: "Ben", color: 4, avatar: { kind: "initial" as const, letter: "B" } },
];

function open(initial: Partial<Initial>, currency = "CAD") {
  const editor = ExpenseEditor({
    token: "t",
    people: PEOPLE,
    tabExpenses: [],
    currency,
    initial: {
      description: "",
      payerId: 1,
      items: [line("10")],
      tax: "",
      tip: "",
      total: "10",
      overall: EVERYONE,
      ...initial,
    },
  });
  return { button: saveButton(editor)!, issue: summaryIssue(editor) };
}

async function save(initial: Partial<Initial>, currency = "CAD") {
  await open(initial, currency).button.onClick();
}

/** The reason beside Save. */
function summaryIssue(node: ReactNode): string | null | undefined {
  if (Array.isArray(node)) return node.map(summaryIssue).find((issue) => issue !== undefined);
  if (!isValidElement<{ children?: ReactNode; issue?: string | null }>(node)) return undefined;
  return node.type === ShareSummary ? node.props.issue : summaryIssue(node.props.children);
}

describe("saving an expense", () => {
  beforeEach(() => {
    updates.length = 0;
    badInputs.length = 0;
    push.mockReset();
    saveExpenseAction.mockReset();
    saveExpenseAction.mockResolvedValue({ ok: true });
  });

  it.each([
    [{ items: [line("10"), line("1O.00")] }, "Enter a valid amount for line 2."],
    [{ items: [line("12,50")] }, "Enter a valid amount for line 1."],
    [{ tax: "abc" }, "Enter a valid tax amount."],
    [{ tip: "1,25.00" }, "Enter a valid tip amount."],
    [{ total: "12,50" }, "Enter a valid total."],
  ])("is blocked by an unreadable amount in %j, which it names", async (initial, message) => {
    const { button, issue } = open(initial);
    expect(button.disabled).toBe(true);
    expect(issue).toBe(message);
    await button.onClick();
    expect(saveExpenseAction).not.toHaveBeenCalled();
  });

  it("names the split that can't be saved", () => {
    const fixed = setShareValue(setKind(EVERYONE, "amount", [1, 2]), 1, "60");
    const { button, issue } = open({ total: "100", items: [line("50")], overall: fixed });
    expect(button.disabled).toBe(true);
    expect(issue).toBe(
      "Everything else: Fixed amounts add up to CA$60.00, more than the CA$50.00 being split.",
    );
    const custom = { ...line("10"), split: setKind(EVERYONE, "percent", [1, 2]) };
    expect(open({ items: [custom] }).issue).toBe(
      "Dish: Percents add up to 0%. They need to add up to 100%.",
    );
  });

  it.each(["", "0"])("asks for a total when it is %j", async (total) => {
    await save({ items: [], total });
    expect(updates).toContain("Enter a valid total.");
    expect(saveExpenseAction).not.toHaveBeenCalled();
  });

  it("saves only a total as a whole split between everyone", async () => {
    await save({ items: [], total: "90" });
    expect(saveExpenseAction.mock.calls[0][1]).toMatchObject({
      splitMode: "even",
      totalCents: 9000,
      items: [],
      shares: [1, 2].map((participantId) => ({
        participantId,
        weightType: "equal",
        weightValue: 10000,
      })),
    });
  });

  it("saves lines with the leftover's split, and an unnamed line as Item", async () => {
    await save({ items: [{ ...line("4"), name: "" }], overall: togglePerson(EVERYONE, 2, [1, 2]) });
    const equal = { weightType: "equal", weightValue: 10000 };
    expect(saveExpenseAction.mock.calls[0][1]).toMatchObject({
      splitMode: "itemized",
      leftover: "shares",
      items: [{ name: "Item", amountCents: 400, quantity: 0 }],
      shares: [
        { participantId: 2, ...equal },
        { participantId: 1, itemIndex: 0, ...equal },
      ],
    });
  });

  it("keeps the mode and items of a whole split that only lists them", async () => {
    await save({ items: [line("4")], listed: true });
    expect(saveExpenseAction.mock.calls[0][1]).toMatchObject({
      splitMode: "even",
      items: [{ name: "Dish", amountCents: 400 }],
    });
  });

  it.each([
    ["a partly typed date", [true, false], {}, "Enter a valid date, or clear it."],
    [
      "a partly typed time",
      [false, true],
      { occurredOn: "2026-07-04" },
      "Enter a valid time, or clear it.",
    ],
    [
      "a two-digit year",
      [false, false],
      { occurredOn: "0026-07-04" },
      "Enter a valid date, or clear it.",
    ],
  ])("is blocked by %s", async (_label, bad, initial, message) => {
    badInputs.push(...bad);
    await save(initial);
    expect(updates).toContain(message);
    expect(saveExpenseAction).not.toHaveBeenCalled();
  });

  it("sends the purchase date and time, or null when blank", async () => {
    await save({ occurredOn: "2026-07-04", occurredTime: "19:42" });
    await save({});
    await save({ occurredOn: "", occurredTime: "19:42" });
    expect(saveExpenseAction.mock.calls.map((call) => call[1])).toMatchObject([
      { occurredOn: "2026-07-04", occurredTime: "19:42" },
      { occurredOn: null, occurredTime: null },
      { occurredOn: null, occurredTime: null },
    ]);
  });

  it("shows the copy for a returned code and stays on the page", async () => {
    saveExpenseAction.mockResolvedValue({ ok: false, code: "description_too_long" });
    await save({});
    expect(updates).toContain("Shorten the description to 200 characters or fewer.");
    expect(push).not.toHaveBeenCalled();
  });

  it("never shows the message of a thrown error", async () => {
    saveExpenseAction.mockRejectedValue(new Error("An error occurred in the Server Components"));
    await save({});
    expect(updates).toContain("Could not save this receipt.");
    expect(updates).not.toContain("An error occurred in the Server Components");
  });

  it("sends exact minor units, with blank fields as 0", async () => {
    await save({ items: [line("1,250.50"), line("")], tax: "", tip: "2", total: "1,252.50" });
    expect(saveExpenseAction.mock.calls[0][1]).toMatchObject({
      items: [{ amountCents: 125050 }, { amountCents: 0 }],
      taxCents: 0,
      tipCents: 200,
      totalCents: 125250,
    });
  });

  it("saves the summed total when none was entered", async () => {
    await save({ items: [line("10.10"), line("0.20")], tax: "1.05", tip: "2", total: "" });
    expect(saveExpenseAction.mock.calls[0][1]).toMatchObject({ totalCents: 1335 });
  });

  it.each([
    [{ items: [line("12,50")] }, "Enter a valid amount for line 1."],
    [{ tax: "abc" }, "Enter a valid tax amount."],
  ])("names the unreadable amount behind an empty total in %j", (initial, message) => {
    expect(open({ ...initial, total: "" }).issue).toBe(message);
  });

  it("sends whole yen on a JPY tab", async () => {
    await save({ items: [line("1,250")], tax: "125", total: "1,375" }, "JPY");
    expect(saveExpenseAction.mock.calls[0][1]).toMatchObject({
      items: [{ amountCents: 1250 }],
      taxCents: 125,
      tipCents: 0,
      totalCents: 1375,
    });
  });
});
