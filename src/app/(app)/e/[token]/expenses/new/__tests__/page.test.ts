import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";
import NewExpenseFlow from "@/components/expense/new-expense-flow";
import NewExpensePage from "../page";

const state = vi.hoisted(() => ({
  viewerId: 7,
  ownerId: 7,
  participants: [] as Array<{
    id: number;
    name: string;
    userId: number | null;
    userDisplayName: string | null;
  }>,
}));

const redirect = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ notFound: vi.fn(), redirect, useRouter: () => ({}) }));
vi.mock("@/lib/actions", () => ({}));
vi.mock("@/lib/auth", () => ({ requireSession: async () => ({ id: state.viewerId }) }));
vi.mock("@/lib/queries", () => ({
  getEventByToken: async () => ({
    event: { id: 1, ownerId: state.ownerId, name: "Trip", currency: "CAD" },
    participants: state.participants,
  }),
  getGroupsForEvent: async () => [],
}));

function findProps(node: ReactNode, type: unknown): Record<string, unknown> | undefined {
  if (Array.isArray(node)) return node.map((n) => findProps(n, type)).find(Boolean);
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  return node.type === type ? node.props : findProps(node.props.children, type);
}

describe("NewExpensePage", () => {
  beforeEach(() => {
    redirect.mockClear();
    state.viewerId = 7;
    state.ownerId = 7;
    state.participants = [
      { id: 1, name: "Ana", userId: 7, userDisplayName: null },
      { id: 2, name: "Ben", userId: 8, userDisplayName: null },
    ];
  });

  it("leaves the starting form to the flow, which opens with one blank line item", async () => {
    const page = await NewExpensePage({ params: Promise.resolve({ token: "t" }) });
    const props = findProps(page, NewExpenseFlow);
    expect(props).toBeDefined();
    expect(props?.editorInitial).toBeUndefined();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("defaults Paid by to the viewer's own participant", async () => {
    const page = await NewExpensePage({ params: Promise.resolve({ token: "t" }) });
    expect(findProps(page, NewExpenseFlow)?.defaultPayerId).toBe(1);
  });

  it("leaves Paid by unset when the owner has no participant of their own", async () => {
    state.viewerId = 99;
    state.ownerId = 99;
    const page = await NewExpensePage({ params: Promise.resolve({ token: "t" }) });
    expect(findProps(page, NewExpenseFlow)?.defaultPayerId).toBeUndefined();
  });

  it("sends someone who isn't on the tab back to it", async () => {
    state.viewerId = 99;
    await NewExpensePage({ params: Promise.resolve({ token: "t" }) });
    expect(redirect).toHaveBeenCalledWith("/e/t");
  });
});
