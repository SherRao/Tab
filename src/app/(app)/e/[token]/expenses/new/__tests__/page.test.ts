import { describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";
import NewExpenseFlow from "@/components/expense/new-expense-flow";
import NewExpensePage from "../page";

vi.mock("next/navigation", () => ({ notFound: vi.fn(), useRouter: () => ({}) }));
vi.mock("@/lib/actions", () => ({}));
vi.mock("@/lib/auth", () => ({ requireSession: async () => ({}) }));
vi.mock("@/lib/queries", () => ({
  getEventByToken: async () => ({
    event: { id: 1, name: "Trip", currency: "CAD" },
    participants: [{ id: 1, name: "Ana", userDisplayName: null }],
  }),
  getGroupsForEvent: async () => [],
}));

function findProps(node: ReactNode, type: unknown): Record<string, unknown> | undefined {
  if (Array.isArray(node)) return node.map((n) => findProps(n, type)).find(Boolean);
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  return node.type === type ? node.props : findProps(node.props.children, type);
}

describe("NewExpensePage", () => {
  it("leaves the starting form to the flow, which opens with one blank line item", async () => {
    const page = await NewExpensePage({ params: Promise.resolve({ token: "t" }) });
    const props = findProps(page, NewExpenseFlow);
    expect(props).toBeDefined();
    expect(props?.editorInitial).toBeUndefined();
  });
});
