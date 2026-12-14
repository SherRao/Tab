import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import NewExpenseFlow, { type NewExpenseFlowProps } from "@/components/expense/new-expense-flow";
import { expense } from "@/content/en/expense";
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
  it("opens on manual entry, with no scan option, when Azure isn't set up", async () => {
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT", "");
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_KEY", "");
    const props = await flowProps();
    expect(props.scanEnabled).toBe(false);
    const html = firstScreen(props);
    expect(html).toContain(expense.editor.saveReceipt);
    expect(html).not.toContain(expense.scan.heading);
  });

  it("opens on the scan card, which says where the photo goes, when Azure is set up", async () => {
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT", "https://tab.cognitiveservices.azure.com");
    vi.stubEnv("AZURE_DOCUMENT_INTELLIGENCE_KEY", "azure-key");
    const props = await flowProps();
    expect(props.scanEnabled).toBe(true);
    const html = firstScreen(props);
    expect(html).toContain("Microsoft Azure");
    expect(html.indexOf("Microsoft Azure")).toBeLessThan(html.indexOf(expense.scan.choosePhoto));
    expect(html).toContain(expense.scan.enterManually);
    expect(html).not.toContain("azure-key");
  });
});
