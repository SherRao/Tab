import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => jar.set(name, value),
    delete: (name: string) => jar.delete(name),
  }),
}));

const linking = vi.hoisted(() => ({ failure: null as Error | null }));
vi.mock("@/lib/participants", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/participants")>();
  return {
    ...actual,
    linkAccountToParticipant: async (participantId: number, userId: number) => {
      if (linking.failure) throw linking.failure;
      return actual.linkAccountToParticipant(participantId, userId);
    },
  };
});

let queries: typeof import("@/lib/queries");
let auth: typeof import("@/lib/auth");
let people: typeof import("@/lib/participants");
let invites: typeof import("@/lib/invite-claim");
let seedUser: (name: string) => Promise<number>;

beforeAll(async () => {
  if (!hasDb) return;
  const { db, runMigrations } = await import("@/db");
  await runMigrations();
  queries = await import("@/lib/queries");
  auth = await import("@/lib/auth");
  people = await import("@/lib/participants");
  invites = await import("@/lib/invite-claim");
  const { users } = await import("@/db/schema");
  seedUser = async (name) => {
    const [user] = await db
      .insert(users)
      .values({ email: `${name}@invites.test`, username: `inv${name}`, displayName: name })
      .returning();
    return user.id;
  };
});

async function newTab(name: string) {
  const { event } = await queries.createEventRecord(name, ["Ann"]);
  return event;
}

const invite = (eventId: number, name: string) =>
  people.addParticipant(eventId, { mode: "invite", name, email: `${name}@invites.test` });

async function linkedUserIds(token: string) {
  const detail = await queries.getEventByToken(token);
  return detail!.participants.map((p) => p.userId);
}

describe.skipIf(!hasDb)("linking invitations by email", () => {
  it("links every invitation to the address on sign-in, once the invite link is gone", async () => {
    const [first, second] = [await newTab("First"), await newTab("Second")];
    await invite(first.id, "dana");
    await invite(second.id, "dana");
    const dana = await seedUser("dana");

    await auth.createSession(dana);

    expect(await linkedUserIds(first.shareToken)).toEqual([null, dana]);
    expect(await linkedUserIds(second.shareToken)).toEqual([null, dana]);
    const detail = await queries.getEventByToken(first.shareToken);
    expect(detail!.participants[1]).toMatchObject({ email: null, invitedAt: null });
  });

  it("limits itself to one event when given one", async () => {
    const [first, second] = [await newTab("Here"), await newTab("There")];
    const eve = await seedUser("eve");
    await invite(first.id, "eve");
    await invite(second.id, "eve");

    expect(await invites.linkInvitesByEmail(eve, first.id)).toBe(1);
    expect(await linkedUserIds(first.shareToken)).toEqual([null, eve]);
    expect(await linkedUserIds(second.shareToken)).toEqual([null, null]);
  });

  it("leaves a guest who only has an email on file", async () => {
    const tab = await newTab("Guest");
    await people.addParticipant(tab.id, {
      mode: "guest",
      name: "Fay",
      email: "fay@invites.test",
    });
    const fay = await seedUser("fay");

    expect(await invites.linkInvitesByEmail(fay)).toBe(0);
    expect(await linkedUserIds(tab.shareToken)).toEqual([null, null]);
  });

  it("leaves an invitation to a different address alone", async () => {
    const tab = await newTab("Other address");
    await invite(tab.id, "ivy");
    const jon = await seedUser("jon");

    await auth.createSession(jon);

    expect(await linkedUserIds(tab.shareToken)).toEqual([null, null]);
  });

  it("still signs in when linking fails", async () => {
    const tab = await newTab("Broken");
    await invite(tab.id, "hal");
    const hal = await seedUser("hal");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    linking.failure = new Error("database unavailable");
    jar.clear();

    await auth.createSession(hal);

    linking.failure = null;
    expect(jar.size).toBe(1);
    expect(error).toHaveBeenCalledWith("[auth] linking invites failed", expect.any(Error));
    expect(await linkedUserIds(tab.shareToken)).toEqual([null, null]);
    error.mockRestore();
  });

  it("signs in someone already on the tab without linking them twice", async () => {
    const tab = await newTab("Twice");
    const gil = await seedUser("gil");
    await people.addParticipant(tab.id, { mode: "account", userId: gil });
    await invite(tab.id, "gil");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await auth.createSession(gil);

    expect(await linkedUserIds(tab.shareToken)).toEqual([null, gil, null]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("reason=already_participate"));
    warn.mockRestore();
  });
});
