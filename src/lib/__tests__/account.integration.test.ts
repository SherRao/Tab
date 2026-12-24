import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

// The signed-in identity for action tests; resolved lazily per call.
let sessionUserId = 0;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const userFor = (id: number) => ({
    id,
    email: `user${id}@test.dev`,
    username: `user${id}`,
    displayName: `User ${id}`,
    avatar: null,
  });
  return {
    ...actual,
    requireSession: async () => userFor(sessionUserId),
    getSessionUser: async () => userFor(sessionUserId),
    currentSessionTokenHash: async () => null,
  };
});

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let account: typeof import("@/lib/account");
let accountActions: typeof import("@/lib/account-actions");
let queries: typeof import("@/lib/queries");
let participantsLib: typeof import("@/lib/participants");
let eq: typeof import("drizzle-orm").eq;

// Usernames must fit the 24-character rule, so keep the per-run suffix short.
const run = Math.random().toString(36).slice(2, 8);
let seq = 0;

async function seedUser(label: string) {
  const n = ++seq;
  const [user] = await dbModule.db
    .insert(schema.users)
    .values({
      email: `acct-${label}-${n}-${run}@test.dev`,
      username: `ac${n}_${run}`,
      displayName: `Acct ${label}`,
    })
    .returning();
  return user;
}

async function userRow(id: number) {
  const [row] = await dbModule.db.select().from(schema.users).where(eq(schema.users.id, id));
  return row;
}

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  account = await import("@/lib/account");
  accountActions = await import("@/lib/account-actions");
  queries = await import("@/lib/queries");
  participantsLib = await import("@/lib/participants");
  ({ eq } = await import("drizzle-orm"));
});

describe.skipIf(!hasDb)("updateProfile", () => {
  it("renames the account and every tab where it's linked shows the new name", async () => {
    const user = await seedUser("rename");
    const [event] = await dbModule.db
      .insert(schema.events)
      .values({ name: "Trip", shareToken: `acct-${run}-rename`, ownerId: user.id })
      .returning();
    await dbModule.db
      .insert(schema.participants)
      .values({ eventId: event.id, name: "Old name", userId: user.id });

    const result = await account.updateProfile(user.id, {
      displayName: "  Sam R.  ",
      username: user.username,
      avatar: "otter",
    });
    expect(result).toEqual({ ok: true });

    const detail = await queries.getEventByToken(event.shareToken);
    const linked = detail!.participants.find((p) => p.userId === user.id)!;
    expect(linked.userDisplayName).toBe("Sam R.");
    expect(linked.userAvatar).toBe("preset:otter");
  });

  it("lowercases a new username and account search finds it", async () => {
    const user = await seedUser("newname");
    const wanted = `Sam_${run}`;
    expect(
      await account.updateProfile(user.id, {
        displayName: "Sam",
        username: wanted,
        avatar: "",
      }),
    ).toEqual({ ok: true });
    expect((await userRow(user.id)).username).toBe(wanted.toLowerCase());
    const searcher = await seedUser("searcher");
    const found = await participantsLib.searchAccounts(searcher.id, wanted.toLowerCase());
    expect(found.map((a) => a.id)).toContain(user.id);
  });

  it("rejects a username another account has and changes nothing", async () => {
    const taker = await seedUser("taker");
    const holder = await seedUser("holder");
    const result = await account.updateProfile(taker.id, {
      displayName: "Changed",
      username: holder.username.toUpperCase(),
      avatar: "fox",
    });
    expect(result).toEqual({ ok: false, error: "username_taken" });
    const row = await userRow(taker.id);
    expect(row.username).toBe(taker.username);
    expect(row.displayName).toBe(taker.displayName);
    expect(row.avatar).toBeNull();
  });

  it("saves an unchanged username without reporting it taken", async () => {
    const user = await seedUser("same");
    expect(
      await account.updateProfile(user.id, {
        displayName: "Same",
        username: user.username,
        avatar: "",
      }),
    ).toEqual({ ok: true });
    expect((await userRow(user.id)).displayName).toBe("Same");
  });

  it("rejects invalid names and usernames", async () => {
    const user = await seedUser("invalid");
    const base = { displayName: "Ok", username: user.username, avatar: "" };
    expect(await account.updateProfile(user.id, { ...base, displayName: "   " })).toEqual({
      ok: false,
      error: "display_name_required",
    });
    expect(await account.updateProfile(user.id, { ...base, displayName: "x".repeat(61) })).toEqual({
      ok: false,
      error: "display_name_required",
    });
    for (const username of ["a", "sam r!"]) {
      expect(await account.updateProfile(user.id, { ...base, username })).toEqual({
        ok: false,
        error: "username_invalid",
      });
    }
    expect((await userRow(user.id)).displayName).toBe(user.displayName);
  });

  it("rejects an unknown preset and keeps the current picture", async () => {
    const user = await seedUser("preset");
    const base = { displayName: "P", username: user.username };
    await account.updateProfile(user.id, { ...base, avatar: "otter" });
    expect(await account.updateProfile(user.id, { ...base, avatar: "dragon" })).toEqual({
      ok: false,
      error: "avatar_invalid",
    });
    expect((await userRow(user.id)).avatar).toBe("preset:otter");

    // Choosing the generated picture again clears the preset.
    expect(await account.updateProfile(user.id, { ...base, avatar: "" })).toEqual({ ok: true });
    expect((await userRow(user.id)).avatar).toBeNull();
  });
});

describe.skipIf(!hasDb)("updateProfileAction", () => {
  it("only ever changes the signed-in user's own account", async () => {
    const me = await seedUser("me");
    const other = await seedUser("other");
    sessionUserId = me.id;

    const form = new FormData();
    form.set("userId", String(other.id));
    form.set("displayName", "Mine");
    form.set("username", me.username);
    form.set("avatar", "owl");
    form.set("email", "hijack@test.dev");
    await expect(accountActions.updateProfileAction(form)).rejects.toThrow(
      "NEXT_REDIRECT:/account?saved=profile",
    );

    const mine = await userRow(me.id);
    expect(mine.displayName).toBe("Mine");
    expect(mine.avatar).toBe("preset:owl");
    expect(mine.email).toBe(me.email);
    const theirs = await userRow(other.id);
    expect(theirs.displayName).toBe(other.displayName);
    expect(theirs.avatar).toBeNull();
  });

  it("sends errors back to the account page as codes", async () => {
    const me = await seedUser("errs");
    sessionUserId = me.id;
    const form = new FormData();
    form.set("displayName", "");
    form.set("username", me.username);
    await expect(accountActions.updateProfileAction(form)).rejects.toThrow(
      "NEXT_REDIRECT:/account?error=display_name_required",
    );
  });
});

describe.skipIf(!hasDb)("default currency", () => {
  it("new accounts default to CAD", async () => {
    const user = await seedUser("cur-new");
    expect((await userRow(user.id)).currency).toBe("CAD");
  });

  it("changes only the signed-in user's currency and nothing else", async () => {
    const me = await seedUser("cur-me");
    const other = await seedUser("cur-other");
    const { event } = await queries.createEventRecord("Old tab", ["Sam"], me.id);
    sessionUserId = me.id;

    const form = new FormData();
    form.set("currency", "EUR");
    form.set("userId", String(other.id));
    await expect(accountActions.updateDefaultCurrencyAction(form)).rejects.toThrow(
      "NEXT_REDIRECT:/account?saved=currency",
    );

    const mine = await userRow(me.id);
    expect(mine.currency).toBe("EUR");
    expect(mine.displayName).toBe(me.displayName);
    expect(mine.username).toBe(me.username);
    expect(mine.avatar).toBeNull();
    expect((await userRow(other.id)).currency).toBe("CAD");
    // Existing tabs keep their currency.
    expect((await queries.getEventByToken(event.shareToken))!.event.currency).toBe("CAD");
  });

  it.each([["XYZ"], ["eur"], [""]])("rejects %j and keeps the default", async (currency) => {
    const me = await seedUser("cur-bad");
    sessionUserId = me.id;
    const form = new FormData();
    form.set("currency", currency);
    await expect(accountActions.updateDefaultCurrencyAction(form)).rejects.toThrow(
      "NEXT_REDIRECT:/account?error=currency_invalid",
    );
    expect((await userRow(me.id)).currency).toBe("CAD");
  });
});

describe.skipIf(!hasDb)("signOutOtherSessions", () => {
  it("keeps only the current session and leaves other users' sessions alone", async () => {
    const me = await seedUser("sessions");
    const someone = await seedUser("bystander");
    const expiresAt = new Date(Date.now() + 60_000);
    const hash = (label: string) => `acct-${run}-${label}`;
    await dbModule.db.insert(schema.sessions).values([
      { userId: me.id, tokenHash: hash("current"), expiresAt },
      { userId: me.id, tokenHash: hash("laptop"), expiresAt },
      { userId: me.id, tokenHash: hash("phone"), expiresAt },
      { userId: someone.id, tokenHash: hash("theirs"), expiresAt },
    ]);

    await account.signOutOtherSessions(me.id, hash("current"));

    const mine = await dbModule.db
      .select({ tokenHash: schema.sessions.tokenHash })
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, me.id));
    expect(mine).toEqual([{ tokenHash: hash("current") }]);
    const theirs = await dbModule.db
      .select({ tokenHash: schema.sessions.tokenHash })
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, someone.id));
    expect(theirs).toEqual([{ tokenHash: hash("theirs") }]);
  });
});

describe.skipIf(!hasDb)("updateNotificationPreferences", () => {
  async function savedRows(userId: number) {
    return dbModule.db
      .select({
        category: schema.notificationPreferences.category,
        inApp: schema.notificationPreferences.inApp,
        email: schema.notificationPreferences.email,
      })
      .from(schema.notificationPreferences)
      .where(eq(schema.notificationPreferences.userId, userId))
      .orderBy(schema.notificationPreferences.category);
  }

  it("stores all five categories for that user only, and saving again overwrites", async () => {
    const me = await seedUser("prefs");
    const someone = await seedUser("prefs-bystander");
    await account.updateNotificationPreferences(me.id, {
      added: { inApp: true, email: true },
      claim_requests: { inApp: false, email: true },
      claim_answers: { inApp: true, email: false },
      payments: { inApp: false, email: false },
      releases: { inApp: true, email: true },
    });
    expect(await savedRows(me.id)).toEqual([
      { category: "added", inApp: true, email: true },
      { category: "claim_answers", inApp: true, email: false },
      { category: "claim_requests", inApp: false, email: true },
      { category: "payments", inApp: false, email: false },
      { category: "releases", inApp: true, email: true },
    ]);
    expect(await savedRows(someone.id)).toEqual([]);
    expect(await queries.getNotificationPreferences(someone.id)).toEqual({
      added: { inApp: true, email: true },
      claim_requests: { inApp: true, email: true },
      claim_answers: { inApp: true, email: true },
      payments: { inApp: true, email: true },
      releases: { inApp: true, email: false },
    });

    await account.updateNotificationPreferences(me.id, {
      added: { inApp: false, email: false },
      claim_requests: { inApp: true, email: true },
      claim_answers: { inApp: true, email: true },
      payments: { inApp: true, email: false },
      releases: { inApp: false, email: false },
    });
    expect(await queries.getNotificationPreferences(me.id)).toEqual({
      added: { inApp: false, email: false },
      claim_requests: { inApp: true, email: true },
      claim_answers: { inApp: true, email: true },
      payments: { inApp: true, email: false },
      releases: { inApp: false, email: false },
    });
  });

  it("ignores an unknown category", async () => {
    const me = await seedUser("prefs-unknown");
    await account.updateNotificationPreferences(me.id, {
      receipts: { inApp: false, email: false },
      payments: { inApp: true, email: false },
    });
    expect(await savedRows(me.id)).toEqual([{ category: "payments", inApp: true, email: false }]);
  });

  it("saves the form for the signed-in user, with an unchecked box as off", async () => {
    const me = await seedUser("prefs-form");
    sessionUserId = me.id;
    const form = new FormData();
    for (const name of [
      "inApp.added",
      "email.added",
      "inApp.claim_requests",
      "email.claim_requests",
      "inApp.claim_answers",
      "email.claim_answers",
      "inApp.payments",
      "email.releases",
      "inApp.receipts",
    ]) {
      form.set(name, "on");
    }
    form.set("userId", "1");
    await expect(accountActions.updateNotificationPreferencesAction(form)).rejects.toThrow(
      "NEXT_REDIRECT:/account?saved=notifications",
    );
    expect(await queries.getNotificationPreferences(me.id)).toEqual({
      added: { inApp: true, email: true },
      claim_requests: { inApp: true, email: true },
      claim_answers: { inApp: true, email: true },
      payments: { inApp: true, email: false },
      releases: { inApp: false, email: true },
    });
    expect((await savedRows(me.id)).map((r) => r.category)).not.toContain("receipts");
  });
});

describe.skipIf(!hasDb)("payment handles", () => {
  const form = (entries: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries(entries)) data.set(name, value);
    return data;
  };
  const save = (entries: Record<string, string>) =>
    expect(accountActions.savePaymentHandleAction(form(entries))).rejects;
  const remove = (entries: Record<string, string>) =>
    expect(accountActions.removePaymentHandleAction(form(entries))).rejects;

  it("saves, replaces, and removes only the signed-in user's own handles", async () => {
    const me = await seedUser("pay-me");
    const other = await seedUser("pay-other");
    sessionUserId = other.id;
    await save({ service: "venmo", handle: "@other-person" }).toThrow("saved=payment_handle");
    const theirs = [{ service: "venmo", label: null, handle: "@other-person" }];

    sessionUserId = me.id;
    const userId = String(other.id);
    await save({ service: "other", label: "Wise", handle: "@sam", userId }).toThrow(
      "NEXT_REDIRECT:/account?saved=payment_handle",
    );
    await save({ service: "venmo", handle: "@sam-old", userId }).toThrow("saved=payment_handle");
    await save({ service: "interac", handle: " sam@example.com " }).toThrow("saved=payment_handle");
    await save({ service: "venmo", handle: "@sam-new" }).toThrow("saved=payment_handle");
    expect(await queries.getPaymentHandles(me.id)).toEqual([
      { service: "interac", label: null, handle: "sam@example.com" },
      { service: "venmo", label: null, handle: "@sam-new" },
      { service: "other", label: "Wise", handle: "@sam" },
    ]);
    expect(await queries.getPaymentHandles(other.id)).toEqual(theirs);

    await remove({ service: "venmo", userId }).toThrow(
      "NEXT_REDIRECT:/account?saved=payment_handle_removed",
    );
    await remove({ service: "zelle" }).toThrow("saved=payment_handle_removed");
    expect((await queries.getPaymentHandles(me.id)).map((h) => h.service)).toEqual([
      "interac",
      "other",
    ]);
    expect(await queries.getPaymentHandles(other.id)).toEqual(theirs);
  });

  it("saves nothing for an invalid handle or an unknown service", async () => {
    const me = await seedUser("pay-bad");
    sessionUserId = me.id;
    await save({ service: "interac", handle: "sam@example.com" }).toThrow("saved=payment_handle");
    await save({ service: "interac", handle: "not an email" }).toThrow(
      "NEXT_REDIRECT:/account?error=payment_interac_invalid",
    );
    await save({ service: "zelle", handle: "sam@example.com" }).toThrow(
      "NEXT_REDIRECT:/account?error=payment_service_invalid",
    );
    await save({ service: "other", label: "Card", handle: "4111 1111 1111 1111" }).toThrow(
      "NEXT_REDIRECT:/account?error=payment_card_number",
    );
    expect(await queries.getPaymentHandles(me.id)).toEqual([
      { service: "interac", label: null, handle: "sam@example.com" },
    ]);
  });

  it("loads several people's handles at once, leaving out those with none", async () => {
    const [ana, ben, cy] = [await seedUser("ana"), await seedUser("ben"), await seedUser("cy")];
    await account.savePaymentHandle(ana.id, { service: "paypal", label: "", handle: "ana" });
    await account.savePaymentHandle(cy.id, { service: "paypal", label: "", handle: "cy" });
    expect(await queries.getPaymentHandlesFor([ana.id, ben.id])).toEqual(
      new Map([[ana.id, [{ service: "paypal", label: null, handle: "ana" }]]]),
    );
    expect(await queries.getPaymentHandlesFor([])).toEqual(new Map());
  });
});
