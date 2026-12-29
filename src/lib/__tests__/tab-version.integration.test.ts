import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AVATAR_PRESETS } from "../avatar-presets";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

let sessionUserId: number;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, requireSession: async () => ({ id: sessionUserId, displayName: "Test" }) };
});

describe.skipIf(!hasDb)("tab version", () => {
  let actions: typeof import("@/lib/actions");
  let account: typeof import("@/lib/account");
  let queries: typeof import("@/lib/queries");
  let people: typeof import("@/lib/participants");
  let tabVersion: (typeof import("@/lib/tab-version"))["tabVersion"];
  let GET: (typeof import("@/app/api/e/[token]/version/route"))["GET"];
  let db: (typeof import("@/db"))["db"];
  let schema: typeof import("@/db/schema");
  let seq = 0;

  beforeAll(async () => {
    const dbModule = await import("@/db");
    await dbModule.runMigrations();
    db = dbModule.db;
    schema = await import("@/db/schema");
    actions = await import("@/lib/actions");
    account = await import("@/lib/account");
    queries = await import("@/lib/queries");
    people = await import("@/lib/participants");
    ({ tabVersion } = await import("@/lib/tab-version"));
    ({ GET } = await import("@/app/api/e/[token]/version/route"));
  });

  async function seedUser(who: string) {
    const username = `ver_${who}_${Date.now().toString(36)}_${seq++}`;
    const [user] = await db
      .insert(schema.users)
      .values({ email: `${username}@test.dev`, username, displayName: who })
      .returning();
    return user;
  }

  /** A tab with its owner, a linked member, and a guest, acting as the owner. */
  async function seed() {
    const [owner, member] = [await seedUser("owner"), await seedUser("member")];
    const { event } = await queries.createEventRecord("Banff", ["Guest"], owner.id);
    await people.addCreator(event.id, owner);
    await people.addCreator(event.id, member);
    sessionUserId = owner.id;
    const token = event.shareToken;
    const rows = (await queries.getEventByToken(token))!.participants;
    const idOf = (userId: number | null) => rows.find((p) => p.userId === userId)!.id;
    return {
      token,
      eventId: event.id,
      owner,
      member,
      ownerPid: idOf(owner.id),
      memberPid: idOf(member.id),
      guestPid: idOf(null),
    };
  }

  const versionOf = async (token: string) => tabVersion((await queries.getTabSnapshot(token))!);

  /** Runs `change` and expects it to give the tab a version it didn't have. */
  async function expectChange(token: string, change: () => Promise<unknown>) {
    const before = await versionOf(token);
    await change();
    expect(await versionOf(token)).not.toBe(before);
  }

  /** Runs a form action, which may finish by redirecting to the tab, but not to an error. */
  async function submit(
    action: (form: FormData) => Promise<unknown>,
    fields: Record<string, string>,
  ) {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    try {
      await action(form);
    } catch (e) {
      expect((e as Error).message).toBe(`NEXT_REDIRECT:/e/${fields.token}`);
    }
  }

  const receipt = (payerId: number, totalCents: number) => ({
    payerId,
    description: "Dinner",
    taxCents: 0,
    tipCents: 0,
    totalCents,
    splitMode: "even" as const,
    items: [],
    shares: [{ participantId: payerId, weightType: "equal" as const, weightValue: 1 }],
  });

  it("stays the same while nothing changes, and ignores other tabs", async () => {
    const [tab, other] = [await seed(), await seed()];
    const before = await versionOf(tab.token);
    expect(await versionOf(tab.token)).toBe(before);
    await expectChange(other.token, () =>
      people.addParticipant(other.eventId, { mode: "guest", name: "Zoe" }),
    );
    expect(await versionOf(tab.token)).toBe(before);
  });

  it("ignores the auto-settle clock, which the page doesn't show", async () => {
    const { token, eventId } = await seed();
    const before = await versionOf(token);
    await db
      .update(schema.events)
      .set({ lastActivityAt: new Date(0), settleWarnedAt: new Date() })
      .where(eq(schema.events.id, eventId));
    expect(await versionOf(token)).toBe(before);
  });

  it("changes with people and with a linked account's name and picture", async () => {
    const { token, eventId, member } = await seed();
    await expectChange(token, () => people.addParticipant(eventId, { mode: "guest", name: "Zoe" }));
    const profile = { username: member.username, displayName: "Renamed", avatar: "" };
    await expectChange(token, () => account.updateProfile(member.id, profile));
    await expectChange(token, () =>
      account.updateProfile(member.id, { ...profile, avatar: AVATAR_PRESETS[0] }),
    );
  });

  it("changes when someone on the tab saves, edits, and removes a payment handle", async () => {
    const { token, member } = await seed();
    const save = (handle: string) =>
      account.savePaymentHandle(member.id, { service: "interac", label: "", handle });
    await expectChange(token, () => save("one@test.dev"));
    await expectChange(token, () => save("two@test.dev"));
    await expectChange(token, () => account.removePaymentHandle(member.id, "interac"));
  });

  it("changes when a receipt is added, edited, and deleted", async () => {
    const { token, eventId, ownerPid } = await seed();
    await expectChange(token, () => actions.saveExpenseAction(token, receipt(ownerPid, 4210)));
    const [{ expense }] = await queries.getExpenses(eventId);
    await expectChange(token, () =>
      actions.updateExpenseAction(token, expense.id, receipt(ownerPid, 4211)),
    );
    await expectChange(token, () =>
      submit(actions.deleteExpenseAction, { token, expenseId: String(expense.id) }),
    );
  });

  it("changes when a payment is added, edited, and deleted", async () => {
    const { token, eventId, ownerPid, memberPid } = await seed();
    await expectChange(token, () =>
      actions.createPaymentAction(token, {
        fromParticipantId: ownerPid,
        toParticipantId: memberPid,
        amountCents: 1000,
      }),
    );
    const [{ id }] = await queries.getPaymentsForEvent(eventId);
    await expectChange(token, () => actions.updatePaymentAction(token, id, { amountCents: 1234 }));
    await expectChange(token, () => actions.deletePaymentAction(token, id));
  });

  it("changes with a group's members", async () => {
    const { token, ownerPid, memberPid } = await seed();
    const created = await actions.createGroupAction(token, "Car", [ownerPid]);
    if (!created.ok) throw new Error(created.code);
    await expectChange(token, () =>
      actions.updateGroupAction(token, created.id, "Car", [ownerPid, memberPid]),
    );
  });

  it("changes with settings, draft, and the owner", async () => {
    const { token, memberPid } = await seed();
    await expectChange(token, () =>
      submit(actions.updateEventSettingsAction, {
        token,
        name: "Banff",
        currency: "CAD",
        description: "Bring boots",
        simplifyDebts: "on",
      }),
    );
    await expectChange(token, () => submit(actions.setDraftAction, { token, draft: "true" }));
    await expectChange(token, () =>
      submit(actions.transferOwnershipAction, { token, participantId: String(memberPid) }),
    );
  });

  it("changes when a claim is requested and decided", async () => {
    const { token, eventId, owner, guestPid } = await seed();
    const participantId = String(guestPid);
    for (const decision of ["deny", "approve"]) {
      sessionUserId = (await seedUser("claimant")).id;
      await expectChange(token, () => submit(actions.requestClaimAction, { token, participantId }));
      sessionUserId = owner.id;
      const [claim] = await queries.getPendingClaims(eventId);
      await expectChange(token, () =>
        submit(actions.decideClaimAction, { token, claimId: String(claim.id), decision }),
      );
    }
  });

  it("has no snapshot for an unknown token", async () => {
    expect(await queries.getTabSnapshot("no-such-tab")).toBeNull();
  });

  // No session or request store exists here, so reading a cookie would throw.
  describe("GET /api/e/[token]/version", () => {
    const get = (token: string) =>
      GET(new Request("http://tab.test"), { params: Promise.resolve({ token }) });

    it("answers only the version, uncached", async () => {
      const { token } = await seed();
      const res = await get(token);
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(await res.json()).toEqual({ version: await versionOf(token) });
    });

    it("answers 404 for an unknown token", async () => {
      const res = await get("no-such-tab");
      expect(res.status).toBe(404);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    });
  });
});
