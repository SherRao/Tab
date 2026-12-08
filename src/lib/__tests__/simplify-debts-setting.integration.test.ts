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
      email: `simplify-owner-${suffix}@test.dev`,
      username: `simplify_owner_${suffix}`,
      displayName: "Owner",
    })
    .returning();
  const [stranger] = await dbModule.db
    .insert(schema.users)
    .values({
      email: `simplify-stranger-${suffix}@test.dev`,
      username: `simplify_stranger_${suffix}`,
      displayName: "Stranger",
    })
    .returning();
  ownerId = owner.id;
  strangerId = stranger.id;
  sessionUserId = ownerId;
});

const toggle = (token: string, enabled: boolean) => {
  const form = new FormData();
  form.set("token", token);
  form.set("enabled", String(enabled));
  return actions.setSimplifyDebtsAction(form);
};

describe.skipIf(!hasDb)("setSimplifyDebtsAction", () => {
  it("new events default to simplified payments on", async () => {
    const { event } = await queries.createEventRecord("Default trip", ["Alice"], ownerId);
    expect((await queries.getEventByToken(event.shareToken))!.event.simplifyDebts).toBe(true);
  });

  it("owner can turn simplified payments off and back on", async () => {
    const { event } = await queries.createEventRecord("Owner trip", ["Alice"], ownerId);
    const token = event.shareToken;
    sessionUserId = ownerId;

    await toggle(token, false);
    expect((await queries.getEventByToken(token))!.event.simplifyDebts).toBe(false);

    await toggle(token, true);
    expect((await queries.getEventByToken(token))!.event.simplifyDebts).toBe(true);
  });

  it("non-owner is redirected with an error and the setting is unchanged", async () => {
    const { event } = await queries.createEventRecord("Stranger trip", ["Alice"], ownerId);
    const token = event.shareToken;

    sessionUserId = strangerId;
    await expect(toggle(token, false)).rejects.toThrow(
      `NEXT_REDIRECT:/e/${token}?settingsError=only_owner_can_change_settings`,
    );
    expect((await queries.getEventByToken(token))!.event.simplifyDebts).toBe(true);
    sessionUserId = ownerId;
  });
});
