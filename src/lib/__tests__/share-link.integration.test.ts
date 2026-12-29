import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

// The viewer is switched per test; 0 means signed out.
const session = vi.hoisted(() => ({ userId: 0 }));
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = () => ({
    id: session.userId,
    email: "",
    username: "viewer",
    displayName: "Viewer",
  });
  return {
    ...actual,
    requireSession: async () => {
      if (session.userId === 0) throw new Error("redirect:/signin");
      return user();
    },
    getSessionUser: async () => (session.userId === 0 ? null : user()),
  };
});

const INVITED_EMAIL = "share-link-invited@test.dev";

let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");
let db: (typeof import("@/db"))["db"];
let schema: typeof import("@/db/schema");
let ownerId: number;
let friendId: number;
let invitedId: number;

beforeAll(async () => {
  if (!hasDb) return;
  ({ db } = await import("@/db"));
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  const rows = await db
    .insert(schema.users)
    .values(
      ["owner", "friend", "invited"].map((who) => ({
        email: `share-link-${who}@test.dev`,
        username: `share_link_${who}`,
        displayName: who,
      })),
    )
    .returning();
  [ownerId, friendId, invitedId] = rows.map((r) => r.id);
});

/** A tab with a linked owner and friend, an unanswered invitation, a receipt, and a payment. */
async function seedTab() {
  session.userId = ownerId;
  const { event, participants } = await queries.createEventRecord(
    "Ski Trip",
    ["Owner", "Friend", { mode: "invite", name: "Ivy", email: INVITED_EMAIL }],
    ownerId,
  );
  const token = event.shareToken;
  const [ownerP, friendP] = participants.map((p) => p.id);
  for (const [id, userId] of [
    [ownerP, ownerId],
    [friendP, friendId],
  ]) {
    await db.update(schema.participants).set({ userId }).where(eq(schema.participants.id, id));
  }
  const receipt = {
    payerId: ownerP,
    description: "Lift passes",
    taxCents: 0,
    tipCents: 0,
    totalCents: 1000,
    splitMode: "even" as const,
    items: [],
    shares: [],
  };
  expect(await actions.saveExpenseAction(token, receipt)).toEqual({ ok: true });
  expect(
    await actions.createPaymentAction(token, { toParticipantId: friendP, amountCents: 100 }),
  ).toEqual({ ok: true });
  return { eventId: event.id, token, friendP, receipt };
}

function formOf(fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return form;
}

/** Where a form action redirects; fails if it doesn't. */
async function redirectOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (e) {
    const { message } = e as Error;
    if (message.startsWith("redirect:")) return message.slice("redirect:".length);
    throw e;
  }
  throw new Error("expected a redirect");
}

const regenerate = (token: string) =>
  redirectOf(() => actions.regenerateShareLinkAction(formOf({ token })));

async function eventRow(eventId: number) {
  const [row] = await db.select().from(schema.events).where(eq(schema.events.id, eventId));
  return row;
}

describe.skipIf(!hasDb)("regenerateShareLinkAction", () => {
  it("gives the owner a new link that opens the same tab", async () => {
    const { eventId, token } = await seedTab();
    const before = (await queries.getTabSnapshot(token))!;

    const target = await regenerate(token);
    const { shareToken } = await eventRow(eventId);
    expect(shareToken).not.toBe(token);
    expect(shareToken).toMatch(/^[\w-]{16}$/);
    expect(target).toBe(`/e/${shareToken}/settings?regenerated=1`);

    // Everything the event page computes balances from is in the snapshot.
    const after = (await queries.getTabSnapshot(shareToken))!;
    expect(after).toEqual({
      ...before,
      event: { ...before.event, shareToken, lastActivityAt: after.event.lastActivityAt },
    });
  });

  it("ends the old link for reads, writes, and a second regenerate", async () => {
    const { eventId, token, receipt } = await seedTab();
    await regenerate(token);
    const row = await eventRow(eventId);

    expect(await queries.getEventByToken(token)).toBeNull();
    expect(await actions.saveExpenseAction(token, receipt)).toMatchObject({
      ok: false,
      code: "event_not_found",
    });
    expect(await queries.getExpenses(eventId)).toHaveLength(1);
    expect(await regenerate(token)).toBe("/");
    expect(await eventRow(eventId)).toEqual(row);
  });

  it("replaces the link once when two regenerates race", async () => {
    const { eventId, token } = await seedTab();
    const targets = await Promise.all([regenerate(token), regenerate(token)]);
    const { shareToken } = await eventRow(eventId);
    const won = `/e/${shareToken}/settings?regenerated=1`;
    expect(targets.filter((t) => t === won)).toHaveLength(1);
  });

  it("refuses anyone but the current owner", async () => {
    const { eventId, token, friendP } = await seedTab();
    const refused = `/e/${token}?settingsError=only_owner_can_change_settings`;

    session.userId = friendId;
    expect(await regenerate(token)).toBe(refused);
    session.userId = 0;
    expect(await regenerate(token)).toBe("/signin");

    session.userId = ownerId;
    await redirectOf(() =>
      actions.transferOwnershipAction(formOf({ token, participantId: String(friendP) })),
    );
    expect(await regenerate(token)).toBe(refused);
    expect((await eventRow(eventId)).shareToken).toBe(token);
  });

  it.each([{ settled: true }, { draft: true }])("keeps the tab's state: %o", async (state) => {
    const { eventId, token } = await seedTab();
    await db.update(schema.events).set(state).where(eq(schema.events.id, eventId));
    await regenerate(token);
    const row = await eventRow(eventId);
    expect(row.shareToken).not.toBe(token);
    expect(row).toMatchObject(state);
  });

  it("lists the new link for people on the tab and people invited to it", async () => {
    const { eventId, token } = await seedTab();
    await regenerate(token);
    const { shareToken } = await eventRow(eventId);

    const participating = await queries.getParticipatingEvents(friendId);
    expect(participating.find((e) => e.id === eventId)!.shareToken).toBe(shareToken);

    const invited = await queries.getPendingInvitations({ id: invitedId, email: INVITED_EMAIL });
    const links = invited.map((e) => e.shareToken);
    expect(links).toContain(shareToken);
    expect(links).not.toContain(token);
  });
});
