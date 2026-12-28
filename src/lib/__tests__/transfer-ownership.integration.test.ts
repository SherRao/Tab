import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

// The viewer is switched per test; 0 means signed out.
const session = vi.hoisted(() => ({ userId: 0 }));
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = (id: number) => ({
    id,
    email: `transfer-${id}@test.dev`,
    username: `transfer_${id}`,
    displayName: `User ${id}`,
  });
  return {
    ...actual,
    requireSession: async () => {
      if (session.userId === 0) throw new Error("NEXT_REDIRECT:/signin");
      return user(session.userId);
    },
    getSessionUser: async () => (session.userId === 0 ? null : user(session.userId)),
  };
});

let queries: typeof import("@/lib/queries");
let people: typeof import("@/lib/participants");
let actions: typeof import("@/lib/actions");
let eventAccess: typeof import("@/lib/event-access");
let ownerId: number;
let samId: number;
let strangerId: number;
let inviteCount = 0;

beforeAll(async () => {
  if (!hasDb) return;
  const { db, runMigrations } = await import("@/db");
  await runMigrations();
  queries = await import("@/lib/queries");
  people = await import("@/lib/participants");
  actions = await import("@/lib/actions");
  eventAccess = await import("@/lib/event-access");
  const { users } = await import("@/db/schema");
  const suffix = Date.now();
  const rows = await db
    .insert(users)
    .values([
      {
        email: `transfer-owner-${suffix}@test.dev`,
        username: `transfer_owner_${suffix}`,
        displayName: "Owner",
      },
      {
        email: `transfer-sam-${suffix}@test.dev`,
        username: `transfer_sam_${suffix}`,
        displayName: "Sam",
      },
      {
        email: `transfer-stranger-${suffix}@test.dev`,
        username: `transfer_stranger_${suffix}`,
        displayName: "Stranger",
      },
    ])
    .returning();
  [ownerId, samId, strangerId] = rows.map((r) => r.id);
});

/** A tab: the owner, Sam (linked), Gus (guest), and Ivy (invited, not accepted). */
async function seedTab(name: string) {
  const { event, participants } = await queries.createEventRecord(
    name,
    [
      { mode: "guest", name: "Gus" },
      {
        mode: "invite",
        name: "Ivy",
        email: `transfer-invite-${++inviteCount}-${Date.now()}@test.dev`,
      },
    ],
    ownerId,
  );
  const [gus, ivy] = participants;
  await people.addCreator(event.id, { id: ownerId, displayName: "Owner" });
  await people.addCreator(event.id, { id: samId, displayName: "Sam" });
  const [, , owner, sam] = (await queries.getEventByToken(event.shareToken))!.participants;
  return {
    eventId: event.id,
    token: event.shareToken,
    ownerP: owner.id,
    samP: sam.id,
    gusP: gus.id,
    ivyP: ivy.id,
  };
}

/** The redirect target an action throws, exactly; fails if it doesn't redirect. */
async function redirectOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (e) {
    const message = (e as Error).message;
    if (message.startsWith("NEXT_REDIRECT:")) return message.slice("NEXT_REDIRECT:".length);
    throw e;
  }
  throw new Error("expected a redirect");
}

const ownerOf = async (token: string) => (await queries.getEventByToken(token))!.event.ownerId;

const transfer = (token: string, participantId: number) => {
  const form = new FormData();
  form.set("token", token);
  form.set("participantId", String(participantId));
  return actions.transferOwnershipAction(form);
};

describe.skipIf(!hasDb)("transferOwnershipAction", () => {
  it("the owner hands the tab to a linked participant, and the owner changes at once", async () => {
    const tab = await seedTab("Hand over");
    session.userId = ownerId;

    expect(await redirectOf(() => transfer(tab.token, tab.samP))).toBe(`/e/${tab.token}`);
    expect(await ownerOf(tab.token)).toBe(samId);
  });

  it("a non-owner participant is refused and nothing changes", async () => {
    const tab = await seedTab("Not yours");
    session.userId = samId;

    expect(await redirectOf(() => transfer(tab.token, tab.samP))).toBe(
      `/e/${tab.token}?settingsError=only_owner_can_change_settings`,
    );
    expect(await ownerOf(tab.token)).toBe(ownerId);
  });

  it("a stranger with no participant on the tab is refused and nothing changes", async () => {
    const tab = await seedTab("Stranger");
    session.userId = strangerId;

    expect(await redirectOf(() => transfer(tab.token, tab.samP))).toBe(
      `/e/${tab.token}?settingsError=only_owner_can_change_settings`,
    );
    expect(await ownerOf(tab.token)).toBe(ownerId);
  });

  it("a guest is refused with the needs-account error and nothing changes", async () => {
    const tab = await seedTab("Guest");
    session.userId = ownerId;

    expect(await redirectOf(() => transfer(tab.token, tab.gusP))).toBe(
      `/e/${tab.token}?settingsError=owner_transfer_needs_account`,
    );
    expect(await ownerOf(tab.token)).toBe(ownerId);
  });

  it("an invited participant who hasn't accepted is refused the same way", async () => {
    const tab = await seedTab("Invited");
    session.userId = ownerId;

    expect(await redirectOf(() => transfer(tab.token, tab.ivyP))).toBe(
      `/e/${tab.token}?settingsError=owner_transfer_needs_account`,
    );
    expect(await ownerOf(tab.token)).toBe(ownerId);
  });

  it("naming the owner's own participant changes nothing", async () => {
    const tab = await seedTab("Self");
    session.userId = ownerId;

    expect(await redirectOf(() => transfer(tab.token, tab.ownerP))).toBe(`/e/${tab.token}`);
    expect(await ownerOf(tab.token)).toBe(ownerId);
  });

  it("a participant id from another tab is not found and nothing changes", async () => {
    const tab = await seedTab("Scoped");
    const other = await seedTab("Other");
    session.userId = ownerId;

    expect(await redirectOf(() => transfer(tab.token, other.samP))).toBe(
      `/e/${tab.token}?settingsError=participant_not_found`,
    );
    expect(await ownerOf(tab.token)).toBe(ownerId);
  });

  it("a signed-out request is sent to sign in and nothing changes", async () => {
    const tab = await seedTab("Signed out");
    session.userId = 0;

    expect(await redirectOf(() => transfer(tab.token, tab.samP))).toBe("/signin");
    expect(await ownerOf(tab.token)).toBe(ownerId);
  });
});

describe.skipIf(!hasDb)("access after a transfer", () => {
  it("the previous owner keeps participant rights but loses the owner-only actions", async () => {
    const tab = await seedTab("After");
    session.userId = ownerId;
    await redirectOf(() => transfer(tab.token, tab.samP));

    const detail = (await queries.getEventByToken(tab.token))!;
    expect(eventAccess.canEditEvent(ownerId, detail)).toBe(true);
    expect(eventAccess.canEditEvent(samId, detail)).toBe(true);

    // Still a participant: may write an expense.
    expect(
      await actions.saveExpenseAction(tab.token, {
        payerId: tab.ownerP,
        description: "Dinner",
        taxCents: 0,
        tipCents: 0,
        totalCents: 1000,
        splitMode: "even" as const,
        items: [],
        shares: [],
      }),
    ).toEqual({ ok: true });

    // No longer the owner: settings, delete, and claim approval are refused.
    const settings = new FormData();
    settings.set("token", tab.token);
    settings.set("name", "Changed");
    expect(await redirectOf(() => actions.updateEventSettingsAction(settings))).toBe(
      `/e/${tab.token}?settingsError=only_owner_can_change_settings`,
    );
    expect(await redirectOf(() => actions.deleteEventAction(tab.token))).toBe(
      `/e/${tab.token}?deleteError=only_owner`,
    );
    const decide = new FormData();
    decide.set("token", tab.token);
    decide.set("claimId", "1");
    decide.set("decision", "approve");
    expect(await redirectOf(() => actions.decideClaimAction(decide))).toBe(
      `/e/${tab.token}?claimError=only_owner_can_decide_claims`,
    );

    // The new owner can now do the owner-only work.
    session.userId = samId;
    const renamed = new FormData();
    renamed.set("token", tab.token);
    renamed.set("name", "Renamed by Sam");
    renamed.set("currency", "CAD");
    renamed.set("simplifyDebts", "on");
    expect(await redirectOf(() => actions.updateEventSettingsAction(renamed))).toBe(
      `/e/${tab.token}`,
    );
  });

  it("the tab lists under the new owner's owned tabs and the previous owner's participating tabs", async () => {
    const tab = await seedTab("Listed");
    session.userId = ownerId;
    await redirectOf(() => transfer(tab.token, tab.samP));

    const sams = (await queries.getOwnedEvents(samId)).map((e) => e.id);
    const owners = (await queries.getOwnedEvents(ownerId)).map((e) => e.id);
    const previousOwnerTabs = (await queries.getParticipatingEvents(ownerId)).map((e) => e.id);
    expect(sams).toContain(tab.eventId);
    expect(owners).not.toContain(tab.eventId);
    expect(previousOwnerTabs).toContain(tab.eventId);
  });
});
