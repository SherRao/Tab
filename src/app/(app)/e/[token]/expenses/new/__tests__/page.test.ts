import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import NewExpenseFlow, { type NewExpenseFlowProps } from "@/components/expense/new-expense-flow";
import { expense } from "@/content/en/expense";
import NewExpensePage from "../page";

const state = vi.hoisted(() => ({
  viewerId: 7,
  ownerId: 7,
  settled: false,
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
    event: { id: 1, ownerId: state.ownerId, name: "Trip", currency: "CAD", settled: state.settled },
    participants: state.participants,
  }),
  getExpenses: async () => [],
  getGroupsForEvent: async () => [],
}));

function findProps(node: ReactNode, type: unknown): Record<string, unknown> | undefined {
  if (Array.isArray(node)) return node.map((n) => findProps(n, type)).find(Boolean);
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  return node.type === type ? node.props : findProps(node.props.children, type);
}

async function flowProps() {
  const page = await NewExpensePage({ params: Promise.resolve({ token: "t" }) });
  return findProps(page, NewExpenseFlow) as unknown as NewExpenseFlowProps;
}

/** What the flow shows first, before anyone touches it. */
const firstScreen = (props: NewExpenseFlowProps) =>
  renderToStaticMarkup(createElement(NewExpenseFlow, props));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("NewExpensePage", () => {
  beforeEach(() => {
    redirect.mockClear();
    state.viewerId = 7;
    state.ownerId = 7;
    state.settled = false;
    state.participants = [
      { id: 1, name: "Ana", userId: 7, userDisplayName: null },
      { id: 2, name: "Ben", userId: 8, userDisplayName: null },
    ];
  });

  it("leaves the starting form to the flow, which opens on the total", async () => {
    const page = await NewExpensePage({ params: Promise.resolve({ token: "t" }) });
    const props = findProps(page, NewExpenseFlow);
    expect(props).toBeDefined();
    expect(props?.editorInitial).toBeUndefined();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("opens on manual entry, with no scan option, when Azure isn't set up", async () => {
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT", "");
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_KEY", "");
    const props = await flowProps();
    expect(props.scanEnabled).toBe(false);
    const html = firstScreen(props);
    expect(html).toContain(expense.editor.saveReceipt);
    expect(html).toContain(expense.editor.addItems);
    expect(html).toContain(">Everyone<");
    expect(html).not.toContain(expense.item.new);
    // Tax and tip can't matter before there are items.
    expect(html).not.toContain(">Tax<");
    expect(html).not.toContain(expense.scan.heading);
  });

  it("opens on the scan card when Azure is set up", async () => {
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT", "https://tab.cognitiveservices.azure.com");
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_KEY", "azure-key");
    const props = await flowProps();
    expect(props.scanEnabled).toBe(true);
    const html = firstScreen(props);
    expect(html).toContain(expense.scan.heading);
    expect(html).toContain(expense.scan.choosePhoto);
    expect(html).toContain(expense.scan.enterManually);
    expect(html).not.toContain("azure-key");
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

  it("sends everyone back from a settled tab, the owner included", async () => {
    state.settled = true;
    await NewExpensePage({ params: Promise.resolve({ token: "t" }) });
    expect(redirect).toHaveBeenCalledWith("/e/t");
  });
});
