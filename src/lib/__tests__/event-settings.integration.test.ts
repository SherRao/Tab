import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const redirectCalls: string[] = [];
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    redirectCalls.push(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

let queries: typeof import("@/lib/queries");
let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let actions: typeof import("@/lib/actions");
let ownerId: number;
let strangerId: number;
let sessionUserId: number;

// Session identity resolves lazily so tests can switch between owner and stranger.
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const userFor = (id: number) => ({
    id,
    email: `user${id}@test.dev`,
    username: `user${id}`,
    displayName: `User ${id}`,
  });
  return {
    ...actual,
    requireSession: async () => userFor(sessionUserId),
    getSessionUser: async () => userFor(sessionUserId),
  };
});

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  schema = await import("@/db/schema");

  const suffix = Date.now();
  const [owner] = await dbModule.db
    .insert(schema.users)
    .values({
      email: `settings-owner-${suffix}@test.dev`,
      username: `settings_owner_${suffix}`,
      displayName: "Owner",
    })
    .returning();
  const [stranger] = await dbModule.db
    .insert(schema.users)
    .values({
      email: `settings-stranger-${suffix}@test.dev`,
      username: `settings_stranger_${suffix}`,
      displayName: "Stranger",
    })
    .returning();
  ownerId = owner.id;
  strangerId = stranger.id;
  sessionUserId = ownerId;
});

type SettingsInput = {
  name?: string;
  startsOn?: string;
  endsOn?: string;
  simplifyDebts?: boolean;
  currency?: string;
  description?: string;
  extra?: Record<string, string>;
};

const save = (token: string, input: SettingsInput = {}) => {
  const form = new FormData();
  form.set("token", token);
  form.set("name", input.name ?? "Trip");
  form.set("startsOn", input.startsOn ?? "");
  form.set("endsOn", input.endsOn ?? "");
  form.set("currency", input.currency ?? "CAD");
  form.set("description", input.description ?? "");
  if (input.simplifyDebts ?? true) form.set("simplifyDebts", "on");
  for (const [key, value] of Object.entries(input.extra ?? {})) form.set(key, value);
  return actions.updateEventSettingsAction(form);
};

const eventFor = async (token: string) => (await queries.getEventByToken(token))!.event;

describe.skipIf(!hasDb)("updateEventSettingsAction", () => {
  it("new events default to simplified payments on", async () => {
    const { event } = await queries.createEventRecord("Default trip", ["Alice"], ownerId);
    expect((await eventFor(event.shareToken)).simplifyDebts).toBe(true);
  });

  it("owner renames, redates, and toggles simplified payments, then lands on the event", async () => {
    const { event } = await queries.createEventRecord("Owner trip", ["Alice"], ownerId);
    const token = event.shareToken;
    sessionUserId = ownerId;

    await expect(
      save(token, {
        name: "  Ski Trip 2027  ",
        startsOn: "2027-01-12",
        endsOn: "2027-01-15",
        simplifyDebts: false,
      }),
    ).rejects.toThrow(`NEXT_REDIRECT:/e/${token}`);
    let saved = await eventFor(token);
    expect(saved.name).toBe("Ski Trip 2027");
    expect(saved.startsOn).toBe("2027-01-12");
    expect(saved.endsOn).toBe("2027-01-15");
    expect(saved.simplifyDebts).toBe(false);

    await expect(
      save(token, { name: "Ski Trip 2027", startsOn: "2027-02-01", simplifyDebts: true }),
    ).rejects.toThrow(`NEXT_REDIRECT:/e/${token}`);
    saved = await eventFor(token);
    expect(saved.startsOn).toBe("2027-02-01");
    expect(saved.endsOn).toBeNull();
    expect(saved.simplifyDebts).toBe(true);

    await expect(save(token, { name: "Ski Trip 2027" })).rejects.toThrow(
      `NEXT_REDIRECT:/e/${token}`,
    );
    saved = await eventFor(token);
    expect(saved.startsOn).toBeNull();
    expect(saved.endsOn).toBeNull();
  });

  it("non-owner is redirected with an error and nothing changes", async () => {
    const { event } = await queries.createEventRecord("Stranger trip", ["Alice"], ownerId);
    const token = event.shareToken;

    sessionUserId = strangerId;
    await expect(
      save(token, { name: "Hijacked", startsOn: "2027-01-01", simplifyDebts: false }),
    ).rejects.toThrow(`NEXT_REDIRECT:/e/${token}?settingsError=only_owner_can_change_settings`);
    sessionUserId = ownerId;

    const saved = await eventFor(token);
    expect(saved.name).toBe("Stranger trip");
    expect(saved.startsOn).toBeNull();
    expect(saved.simplifyDebts).toBe(true);
  });

  it("rejects a blank or too-long name and leaves the event unchanged", async () => {
    const { event } = await queries.createEventRecord("Named trip", ["Alice"], ownerId);
    const token = event.shareToken;
    sessionUserId = ownerId;

    for (const name of ["", "   ", "x".repeat(101)]) {
      await expect(save(token, { name, simplifyDebts: false })).rejects.toThrow(
        `NEXT_REDIRECT:/e/${token}/settings?error=name`,
      );
    }
    const saved = await eventFor(token);
    expect(saved.name).toBe("Named trip");
    expect(saved.simplifyDebts).toBe(true);
  });

  it("rejects a range that ends before it starts and leaves the event unchanged", async () => {
    const { event } = await queries.createEventRecord("Dated trip", ["Alice"], ownerId);
    const token = event.shareToken;
    sessionUserId = ownerId;

    await expect(
      save(token, { name: "Moved trip", startsOn: "2027-01-15", endsOn: "2027-01-12" }),
    ).rejects.toThrow(`NEXT_REDIRECT:/e/${token}/settings?error=dates`);
    await expect(save(token, { name: "Moved trip", endsOn: "2027-01-12" })).rejects.toThrow(
      `NEXT_REDIRECT:/e/${token}/settings?error=dates`,
    );
    const saved = await eventFor(token);
    expect(saved.name).toBe("Dated trip");
    expect(saved.startsOn).toBeNull();
  });

  it("ignores forged owner, token, and settled fields", async () => {
    const { event } = await queries.createEventRecord("Forged trip", ["Alice"], ownerId);
    const token = event.shareToken;
    sessionUserId = ownerId;

    await expect(
      save(token, {
        name: "Forged trip",
        extra: {
          ownerId: String(strangerId),
          shareToken: "forged-token",
          settled: "on",
        },
      }),
    ).rejects.toThrow(`NEXT_REDIRECT:/e/${token}`);
    const saved = await eventFor(token);
    expect(saved.ownerId).toBe(ownerId);
    expect(saved.shareToken).toBe(token);
    expect(saved.settled).toBe(false);
  });

  describe("currency", () => {
    /** A tab with Alice and Bob, and optionally a 1774 expense or payment. */
    async function tab(money: "none" | "expense" | "payment" = "none") {
      const { event, participants } = await queries.createEventRecord(
        "Currency trip",
        ["Alice", "Bob"],
        ownerId,
      );
      const [alice, bob] = participants.map((p) => p.id);
      if (money === "expense") {
        await dbModule.db
          .insert(schema.expenses)
          .values({ eventId: event.id, payerId: alice, totalCents: 1774, splitMode: "even" });
      } else if (money === "payment") {
        await dbModule.db.insert(schema.payments).values({
          eventId: event.id,
          fromParticipantId: bob,
          toParticipantId: alice,
          amountCents: 1774,
        });
      }
      return event.shareToken;
    }

    it("reports whether a tab has money", async () => {
      for (const [money, expected] of [
        ["none", false],
        ["expense", true],
        ["payment", true],
      ] as const) {
        const token = await tab(money);
        expect(await queries.eventHasMoney((await eventFor(token)).id)).toBe(expected);
      }
    });

    it("changes between same-decimal currencies with money and keeps the amounts", async () => {
      sessionUserId = ownerId;
      const token = await tab("expense");
      await expect(save(token, { currency: "EUR" })).rejects.toThrow(`NEXT_REDIRECT:/e/${token}`);
      const saved = await eventFor(token);
      expect(saved.currency).toBe("EUR");
      const [row] = await queries.getExpenses(saved.id);
      expect(row.expense.totalCents).toBe(1774);
    });

    it("changes decimals on an empty tab", async () => {
      sessionUserId = ownerId;
      const token = await tab();
      await expect(save(token, { currency: "JPY" })).rejects.toThrow(`NEXT_REDIRECT:/e/${token}`);
      expect((await eventFor(token)).currency).toBe("JPY");
    });

    it.each([["expense"], ["payment"]] as const)(
      "refuses a change of decimals once the tab has a %s, saving nothing",
      async (money) => {
        sessionUserId = ownerId;
        const token = await tab(money);
        await expect(
          save(token, {
            name: "Renamed",
            startsOn: "2027-01-12",
            simplifyDebts: false,
            currency: "JPY",
          }),
        ).rejects.toThrow(`NEXT_REDIRECT:/e/${token}/settings?error=currency_decimals`);
        const saved = await eventFor(token);
        expect(saved.currency).toBe("CAD");
        expect(saved.name).toBe("Currency trip");
        expect(saved.startsOn).toBeNull();
        expect(saved.simplifyDebts).toBe(true);
      },
    );

    it.each([["XYZ"], ["usd"], [""]])("rejects the code %j", async (currency) => {
      sessionUserId = ownerId;
      const token = await tab();
      await expect(save(token, { currency })).rejects.toThrow(
        `NEXT_REDIRECT:/e/${token}/settings?error=currency`,
      );
      expect((await eventFor(token)).currency).toBe("CAD");
    });

    it("ignores a non-owner's currency change", async () => {
      const token = await tab();
      sessionUserId = strangerId;
      await expect(save(token, { currency: "EUR" })).rejects.toThrow(
        `NEXT_REDIRECT:/e/${token}?settingsError=only_owner_can_change_settings`,
      );
      sessionUserId = ownerId;
      expect((await eventFor(token)).currency).toBe("CAD");
    });
  });
});

describe.skipIf(!hasDb)("tab description", () => {
  it("saves a description with the other settings, then clears it when blank", async () => {
    sessionUserId = ownerId;
    const { event } = await queries.createEventRecord("Described trip", ["Alice"], ownerId);
    const token = event.shareToken;

    await expect(
      save(token, { description: "Four nights in Lisbon\nAirbnb only" }),
    ).rejects.toThrow(`NEXT_REDIRECT:/e/${token}`);
    expect((await eventFor(token)).description).toBe("Four nights in Lisbon\nAirbnb only");

    await expect(save(token, { description: "  " })).rejects.toThrow(`NEXT_REDIRECT:/e/${token}`);
    expect((await eventFor(token)).description).toBeNull();
  });

  it("refuses a description over 500 characters and keeps the stored one", async () => {
    sessionUserId = ownerId;
    const { event } = await queries.createEventRecord(
      "Kept description",
      ["Alice"],
      ownerId,
      undefined,
      "CAD",
      "Stored text",
    );
    const token = event.shareToken;

    await expect(save(token, { description: "a".repeat(501) })).rejects.toThrow(
      `NEXT_REDIRECT:/e/${token}/settings?error=description`,
    );
    const saved = await eventFor(token);
    expect(saved.description).toBe("Stored text");
    expect(saved.name).toBe("Kept description");
  });

  it("counts a CRLF line break as one character and stores it as LF", async () => {
    sessionUserId = ownerId;
    const { event } = await queries.createEventRecord("Line breaks", ["Alice"], ownerId);
    const token = event.shareToken;
    const text = `${"a".repeat(249)}\n${"b".repeat(250)}`;

    await expect(save(token, { description: text.replace(/\n/g, "\r\n") })).rejects.toThrow(
      `NEXT_REDIRECT:/e/${token}`,
    );
    expect((await eventFor(token)).description).toBe(text);
  });

  it("lets only the owner change the description", async () => {
    const { event } = await queries.createEventRecord(
      "Guarded description",
      ["Alice"],
      ownerId,
      undefined,
      "CAD",
      "Original",
    );
    const token = event.shareToken;

    sessionUserId = strangerId;
    await expect(save(token, { description: "Hijacked" })).rejects.toThrow(
      `NEXT_REDIRECT:/e/${token}?settingsError=only_owner_can_change_settings`,
    );
    sessionUserId = ownerId;
    expect((await eventFor(token)).description).toBe("Original");
  });

  it("stores the description entered on /create, and refuses one over 500 characters", async () => {
    sessionUserId = ownerId;
    const form = new FormData();
    form.set("name", "Created with a description");
    form.set("participants", "Sam");
    form.set("currency", "CAD");
    form.set("description", "Dinner for ten\r\nsplit by course");
    const before = redirectCalls.length;
    await expect(actions.createEventAction(form)).rejects.toThrow("NEXT_REDIRECT:/e/");
    const token = redirectCalls[before].replace(/^\/e\//, "");
    expect((await eventFor(token)).description).toBe("Dinner for ten\nsplit by course");

    const tooLong = new FormData();
    tooLong.set("name", "Too long");
    tooLong.set("participants", "Sam");
    tooLong.set("currency", "CAD");
    tooLong.set("description", "a".repeat(501));
    await expect(actions.createEventAction(tooLong)).rejects.toThrow(
      "NEXT_REDIRECT:/create?error=description",
    );
  });
});
