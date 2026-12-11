import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ComponentProps, type ReactNode } from "react";
import ExpenseEditor from "../expense-editor";
import type { EditorItem } from "../line-item-row";

// The editor is called as a plain function so Save can be clicked without a DOM:
// state is its initial value, and every state update is recorded.
const updates = vi.hoisted((): unknown[] => []);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [
    typeof initial === "function" ? initial() : initial,
    (value: unknown) => updates.push(value),
  ],
  useMemo: (compute: () => unknown) => compute(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
const saveExpenseAction = vi.hoisted(() => vi.fn());
vi.mock("@/lib/actions", () => ({ saveExpenseAction }));

type Initial = NonNullable<ComponentProps<typeof ExpenseEditor>["initial"]>;
type ButtonProps = { className?: string; onClick: () => Promise<void>; children?: ReactNode };

function saveButton(node: ReactNode): ButtonProps | undefined {
  if (Array.isArray(node)) return node.map(saveButton).find(Boolean);
  if (!isValidElement<ButtonProps>(node)) return undefined;
  if (node.type === "button" && node.props.className?.includes("btn-ink")) return node.props;
  return saveButton(node.props.children);
}

function line(amount: string): EditorItem {
  return { name: "Dish", amount, participantIds: [1], quantity: "", participantQuantities: {} };
}

async function save(initial: Partial<Initial>, currency = "CAD") {
  const editor = ExpenseEditor({
    token: "t",
    participants: [{ id: 1, name: "Ana" }],
    currency,
    initial: {
      description: "",
      payerId: 1,
      items: [line("10")],
      tax: "",
      tip: "",
      total: "10",
      splitMode: "itemized",
      selectedParticipantIds: [1],
      ...initial,
    },
  });
  await saveButton(editor)!.onClick();
}

describe("saving an expense", () => {
  beforeEach(() => {
    updates.length = 0;
    saveExpenseAction.mockReset();
  });

  it.each([
    [{ items: [line("10"), line("1O.00")] }, "Enter a valid amount for line 2."],
    [{ items: [line("12,50")] }, "Enter a valid amount for line 1."],
    [{ tax: "abc" }, "Enter a valid tax amount."],
    [{ tip: "1,25.00" }, "Enter a valid tip amount."],
    [{ total: "12,50" }, "Enter a valid total."],
  ])("is blocked by an unreadable amount in %j", async (initial, message) => {
    await save(initial);
    expect(updates).toContain(message);
    expect(saveExpenseAction).not.toHaveBeenCalled();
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
