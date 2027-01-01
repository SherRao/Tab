import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sign } from "@sherrao/admin-contract";

const overviewMock = vi.hoisted(() => vi.fn());
const tabsMock = vi.hoisted(() => vi.fn());
const scansMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/queries", () => ({
  getAdminOverviewCounts: (...args: unknown[]) => overviewMock(...args),
  getAdminTabsPage: (...args: unknown[]) => tabsMock(...args),
}));
vi.mock("@/lib/scan-limits", () => ({
  monthlyScanUsage: (...args: unknown[]) => scansMock(...args),
}));

const { GET } = await import("../route");

const SECRET = "test-admin-secret";
const REJECTION = { ok: false, message: expect.any(String), fieldErrors: [] };
const BASE = "https://tab.test/api/admin/v1/reports";

function call(key: string, query = "") {
  const url = `${BASE}/${key}${query}`;
  const headers = sign({ secret: SECRET, method: "GET", url });
  return GET(new Request(url, { headers }), { params: Promise.resolve({ key }) });
}

beforeEach(() => {
  vi.stubEnv("ADMIN_API_SECRETS", SECRET);
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NEXT_APP_URL", "https://tab.test");
  overviewMock.mockReset().mockResolvedValue({
    accounts: { total: 12, week: 3, month: 5 },
    activeAccounts: 1,
    googleConnections: 0,
    tabs: { total: 0, week: 0, month: 0 },
    people: { linked: 0, invited: 0, guest: 0 },
    receipts: 0,
    payments: 0,
  });
  scansMock.mockReset().mockResolvedValue({ used: 42, limit: 500 });
  tabsMock.mockReset().mockResolvedValue({
    total: 1,
    hasMore: false,
    rows: [
      {
        name: "Dinner",
        shareToken: "tok",
        createdAt: new Date("2026-12-21T00:00:00Z"),
        currency: "CAD",
        ownerUsername: "ana",
        people: 2,
        receipts: 1,
        totalCents: 100,
      },
    ],
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/admin/v1/reports/[key]", () => {
  it("answers the overview figures", async () => {
    const res = await call("overview");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.table).toBeNull();
    expect(body.stats[0]).toEqual({
      label: "Accounts",
      value: "12",
      hint: "+3 in 7 days · +5 in 30 days",
      report: "accounts",
    });
    expect(body.stats.at(-1).value).toBe("42 of 500");
  });

  it("answers a page of tabs with links on the app origin", async () => {
    const res = await call("tabs", "?limit=10&offset=20");
    expect(res.status).toBe(200);
    expect(tabsMock).toHaveBeenCalledWith({ limit: 10, offset: 20 });
    const body = await res.json();
    expect(body.table.rows[0][0]).toEqual({ text: "Dinner", href: "https://tab.test/e/tok" });
  });

  it("refuses bad paging with 400", async () => {
    for (const query of ["?limit=-1", "?offset=abc"]) {
      const res = await call("tabs", query);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual(REJECTION);
    }
    expect(tabsMock).not.toHaveBeenCalled();
  });

  it("answers 404 for any other report", async () => {
    const res = await call("payments");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      ok: false,
      message: 'Tab has no report named "payments".',
      fieldErrors: [],
    });
    expect(overviewMock).not.toHaveBeenCalled();
  });
});
