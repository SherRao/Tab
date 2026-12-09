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
  const dbModule = await import("@/db");
  await dbModule.runMigrations();
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  const schema = await import("@/db/schema");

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
  extra?: Record<string, string>;
};

const save = (token: string, input: SettingsInput = {}) => {
  const form = new FormData();
  form.set("token", token);
  form.set("name", input.name ?? "Trip");
  form.set("startsOn", input.startsOn ?? "");
  form.set("endsOn", input.endsOn ?? "");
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

  it("ignores forged owner, token, currency, and settled fields", async () => {
    const { event } = await queries.createEventRecord("Forged trip", ["Alice"], ownerId);
    const token = event.shareToken;
    sessionUserId = ownerId;

    await expect(
      save(token, {
        name: "Forged trip",
        extra: {
          ownerId: String(strangerId),
          shareToken: "forged-token",
          currency: "EUR",
          settled: "on",
        },
      }),
    ).rejects.toThrow(`NEXT_REDIRECT:/e/${token}`);
    const saved = await eventFor(token);
    expect(saved.ownerId).toBe(ownerId);
    expect(saved.shareToken).toBe(token);
  });
});
