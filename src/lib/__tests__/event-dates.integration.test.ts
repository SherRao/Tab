import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

/** Like Next's redirect, stop the action at the redirect so nothing after it runs. */
class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`redirect ${url}`);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));

const owner = { email: "dates-owner@test.dev", username: "datesowner", displayName: "Dates Owner" };
let ownerId: number;

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    requireSession: async () => ({ id: ownerId, ...owner }),
    getSessionUser: async () => ({ id: ownerId, ...owner }),
  };
});

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");
let eq: typeof import("drizzle-orm").eq;

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  ({ eq } = await import("drizzle-orm"));
  const [user] = await dbModule.db.insert(schema.users).values(owner).returning();
  ownerId = user.id;
});

async function eventCount() {
  const rows = await dbModule.db
    .select({ id: schema.events.id })
    .from(schema.events)
    .where(eq(schema.events.ownerId, ownerId));
  return rows.length;
}

/** Run createEventAction and return the URL it redirected to. */
async function submit(fields: Record<string, string>) {
  const form = new FormData();
  form.set("name", "Lake weekend");
  form.set("participants", "Sam");
  form.set("currency", "CAD");
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  try {
    await actions.createEventAction(form);
  } catch (err) {
    if (err instanceof RedirectSignal) return err.url;
    throw err;
  }
  throw new Error("expected a redirect");
}

async function datesFor(url: string) {
  const token = url.replace(/^\/e\//, "");
  const detail = await queries.getEventByToken(token);
  return { startsOn: detail?.event.startsOn, endsOn: detail?.event.endsOn };
}

describe.skipIf(!hasDb)("event dates on creation", () => {
  let before: number;
  beforeEach(async () => {
    before = await eventCount();
  });

  it("creates an undated event when no dates are submitted", async () => {
    const url = await submit({});
    expect(url).toMatch(/^\/e\/[A-Za-z0-9_-]+$/);
    expect(await datesFor(url)).toEqual({ startsOn: null, endsOn: null });
  });

  it("stores a single day with no end", async () => {
    const url = await submit({ startsOn: "2026-07-04", endsOn: "" });
    expect(await datesFor(url)).toEqual({ startsOn: "2026-07-04", endsOn: null });
  });

  it("stores a range exactly as submitted", async () => {
    const url = await submit({ startsOn: "2026-12-30", endsOn: "2027-01-02" });
    expect(await datesFor(url)).toEqual({ startsOn: "2026-12-30", endsOn: "2027-01-02" });
  });

  it.each([
    ["an impossible day", { startsOn: "2026-02-30" }],
    ["a non-date", { startsOn: "next week" }],
    ["an end without a start", { endsOn: "2026-07-06" }],
    ["an end on the start day", { startsOn: "2026-07-04", endsOn: "2026-07-04" }],
    ["an end before the start", { startsOn: "2026-07-06", endsOn: "2026-07-04" }],
  ])("rejects %s without creating an event", async (_label, fields) => {
    expect(await submit(fields)).toBe("/create?error=dates");
    expect(await eventCount()).toBe(before);
  });

  it("is backed by a database check on the range", async () => {
    await expect(
      queries.createEventRecord("Bad range", ["Sam"], ownerId, {
        startsOn: "2026-07-06",
        endsOn: "2026-07-04",
      }),
    ).rejects.toThrow();
    await expect(
      queries.createEventRecord("End only", ["Sam"], ownerId, {
        startsOn: null,
        endsOn: "2026-07-04",
      }),
    ).rejects.toThrow();
  });
});

describe.skipIf(!hasDb)("currency on creation", () => {
  async function currencyFor(url: string) {
    const detail = await queries.getEventByToken(url.replace(/^\/e\//, ""));
    return detail?.event.currency;
  }

  it("stores the picked currency", async () => {
    const url = await submit({ currency: "JPY" });
    expect(url).toMatch(/^\/e\//);
    expect(await currencyFor(url)).toBe("JPY");
  });

  it.each([["XYZ"], ["usd"], ["CAD "], [""]])(
    "rejects %j without creating an event",
    async (currency) => {
      const before = await eventCount();
      expect(await submit({ currency })).toBe("/create?error=currency");
      expect(await eventCount()).toBe(before);
    },
  );

  it("defaults direct inserts to CAD", async () => {
    const { event } = await queries.createEventRecord("No currency given", ["Sam"], ownerId);
    expect(event.currency).toBe("CAD");
  });
});

describe.skipIf(!hasDb)("link preview fields", () => {
  it("reads the name, dates, currency, and participant count by token", async () => {
    const dates = { startsOn: "2026-07-04", endsOn: "2026-07-06" };
    const url = await submit({ ...dates, currency: "EUR", name: "Lisbon trip" });
    expect(await queries.getEventPreviewByToken(url.replace(/^\/e\//, ""))).toEqual({
      name: "Lisbon trip",
      ...dates,
      currency: "EUR",
      participantCount: 2,
    });
    expect(await queries.getEventPreviewByToken("no-such-token")).toBeNull();
  });
});
