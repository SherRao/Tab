import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";
import ExpenseEditor from "../expense-editor";
import { ItemFields } from "../item-line";
import { MoneyInput } from "@/components/ui/money-input";
import { EVERYONE } from "@/lib/split-value";

// The editor is called as a plain function, with state kept between calls, so
// typing and re-rendering work without a DOM.
const hooks = vi.hoisted(() => ({ state: [] as unknown[], next: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const slot = hooks.next++;
    if (!(slot in hooks.state)) {
      hooks.state[slot] = typeof initial === "function" ? initial() : initial;
    }
    return [
      hooks.state[slot],
      (value: unknown) => {
        hooks.state[slot] = typeof value === "function" ? value(hooks.state[slot]) : value;
      },
    ];
  },
  useRef: () => ({ current: null }),
  useMemo: (compute: () => unknown) => compute(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/lib/actions", () => ({}));

type Props = {
  children?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  onPatch: (patch: { amount: string }) => void;
};

function find(node: ReactNode, type: unknown): Props[] {
  if (Array.isArray(node)) return node.flatMap((child) => find(child, type));
  if (!isValidElement<Props>(node)) return [];
  return node.type === type ? [node.props] : find(node.props.children, type);
}

function render() {
  hooks.next = 0;
  return ExpenseEditor({
    token: "t",
    people: [{ id: 1, name: "Ana", color: 0, avatar: { kind: "initial", letter: "A" } }],
    currency: "CAD",
    tabExpenses: [],
    initial: {
      description: "",
      payerId: 1,
      items: [{ id: 1, name: "", amount: "", quantity: "", split: EVERYONE }],
      tax: "",
      tip: "",
      total: "",
      overall: EVERYONE,
    },
  });
}

// The money fields outside the line items, in the order they appear.
const moneyField = (index: number) => find(render(), MoneyInput)[index];
const total = () => moneyField(0);
const typeLine = (amount: string) => find(render(), ItemFields)[0].onPatch({ amount });

describe("who the total belongs to", () => {
  beforeEach(() => {
    hooks.state = [];
  });

  it("keeps following the amounts while the total is untouched", () => {
    typeLine("10");
    expect(total().value).toBe("10.00");
    typeLine("20");
    expect(total().value).toBe("20.00");
    moneyField(1).onChange("2");
    moneyField(2).onChange("3");
    expect(total().value).toBe("25.00");
  });

  it("keeps a typed total, even one equal to the sum", () => {
    typeLine("10");
    total().onChange("10.00");
    typeLine("20");
    moneyField(1).onChange("2");
    expect(total().value).toBe("10.00");
  });

  it("follows the amounts again once the total is emptied and left", () => {
    typeLine("10");
    total().onChange("");
    expect(total().value).toBe("");
    total().onBlur!();
    expect(total().value).toBe("10.00");
  });
});
