import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";
import { and, eq } from "drizzle-orm";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const sendEmailMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/email", () => ({ sendEmail: (...args: unknown[]) => sendEmailMock(...args) }));

// The signed-in account, switched per step; 0 means signed out.
const session = vi.hoisted(() => ({ userId: 0 }));
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = (id: number) => ({
    id,
    email: `notif-${id}@test.dev`,
    username: `notif_${id}`,
    displayName: `User ${id}`,
    avatar: null,
    currency: "CAD",
  });
  return {
    ...actual,
    requireSession: async (next?: string) => {
      if (session.userId === 0) throw new Error(`NEXT_REDIRECT:/signin?next=${next ?? ""}`);
      return user(session.userId);
    },
    getSessionUser: async () => (session.userId === 0 ? null : user(session.userId)),
  };
});

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");
let account: typeof import("@/lib/account");
let notificationActions: typeof import("@/lib/notification-actions");
let lib: typeof import("@/lib/notifications");

const run = Math.random().toString(36).slice(2, 8);
let seq = 0;

type User = { id: number; email: string; displayName: string };

async function seedUser(displayName: string): Promise<User> {
  const n = ++seq;
  const [row] = await dbModule.db
    .insert(schema.users)
    .values({ email: `nt-${n}-${run}@test.dev`, username: `nt${n}_${run}`, displayName })
    .returning();
  return row;
}

/** Run an action that redirects; returns the redirect target. */
async function redirectOf(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
  } catch (err) {
    const match = /^NEXT_REDIRECT:(.*)$/.exec((err as Error).message);
    if (match) return match[1];
    throw err;
  }
  throw new Error("expected a redirect");
}

function form(fields: Record<string, string | number>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, String(value));
  return data;
}

/** A tab owned by Maya, with Maya and Sam linked and a guest "Jo". */
async function setupTab(name = "Tofino weekend", currency = "CAD") {
  const maya = await seedUser("Maya");
  const sam = await seedUser("Sam");
  const [event] = await dbModule.db
    .insert(schema.events)
    .values({ name, shareToken: `nt-${run}-${++seq}`, ownerId: maya.id, currency })
    .returning();
  const [mayaP, samP, joP] = await dbModule.db
    .insert(schema.participants)
    .values([
      { eventId: event.id, name: "Maya", userId: maya.id },
      { eventId: event.id, name: "Sam", userId: sam.id },
      { eventId: event.id, name: "Jo" },
    ])
    .returning();
  return { event, maya, sam, mayaP, samP, joP };
}

/** A tab owned by Maya with a guest Sam can ask to claim; Sam isn't on it yet. */
async function setupClaimTab() {
  const maya = await seedUser("Maya");
  const sam = await seedUser("Sam");
  const [event] = await dbModule.db
    .insert(schema.events)
    .values({ name: "Tofino weekend", shareToken: `nt-${run}-${++seq}`, ownerId: maya.id })
    .returning();
  const [mayaP, guest] = await dbModule.db
    .insert(schema.participants)
    .values([
      { eventId: event.id, name: "Maya", userId: maya.id },
      { eventId: event.id, name: "Sam" },
    ])
    .returning();
  return { event, maya, sam, mayaP, guest };
}

async function rowsFor(userId: number) {
  return dbModule.db
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.userId, userId));
}

/** Emails sent to `user`, by subject. */
function emailsTo(user: User) {
  return sendEmailMock.mock.calls
    .map(([message]) => message as { to: string; subject: string; text: string; html: string })
    .filter((m) => m.to === user.email);
}

async function requestClaim(as: User, token: string, participantId: number) {
  session.userId = as.id;
  await actions.requestClaimAction(form({ token, participantId }));
}

async function decideClaim(as: User, token: string, claimId: number, decision: string) {
  session.userId = as.id;
  await actions.decideClaimAction(form({ token, claimId, decision }));
}

async function recordPayment(
  as: User,
  token: string,
  input: { fromParticipantId?: number; toParticipantId: number; amountCents: number },
) {
  session.userId = as.id;
  return actions.createPaymentAction(token, input);
}

async function setPrefs(
  user: User,
  category: string,
  channels: { inApp: boolean; email: boolean },
) {
  await account.updateNotificationPreferences(user.id, { [category]: channels });
}

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  account = await import("@/lib/account");
  notificationActions = await import("@/lib/notification-actions");
  lib = await import("@/lib/notifications");
});

beforeEach(() => {
  sendEmailMock.mockReset();
  sendEmailMock.mockResolvedValue(true);
});

describe.skipIf(!hasDb)("being added to a tab", () => {
  it("notifies an account added by username, and not a guest or an email invite", async () => {
    const { event, maya } = await setupTab();
    const priya = await seedUser("Priya");
    const lee = await seedUser("Lee");
    session.userId = maya.id;
    const add = (entry: unknown) =>
      actions.addParticipantsAction(
        form({ token: event.shareToken, entries: JSON.stringify([entry]) }),
      );

    await add({ mode: "account", userId: priya.id });
    await add({ mode: "guest", name: "Robin" });
    await add({ mode: "invite", name: "Lee", email: lee.email });

    const priyaRows = await rowsFor(priya.id);
    expect(priyaRows).toHaveLength(1);
    expect(priyaRows[0]).toMatchObject({
      type: "added_to_tab",
      eventId: event.id,
      actorUserId: maya.id,
      readAt: null,
    });
    expect(emailsTo(priya)).toHaveLength(1);
    expect(emailsTo(priya)[0].subject).toBe('Maya added you to "Tofino weekend"');

    // The invited address gets only the invitation, and no notification exists for Lee.
    expect(await rowsFor(lee.id)).toHaveLength(0);
    expect(emailsTo(lee).map((m) => m.subject)).toEqual(['You\'re on the "Tofino weekend" tab']);
    const forEvent = await dbModule.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.eventId, event.id));
    expect(forEvent).toHaveLength(1);
  });

  it("notifies an account picked while creating the tab, and not the creator", async () => {
    const maya = await seedUser("Maya");
    const sam = await seedUser("Sam");
    session.userId = maya.id;
    const url = await redirectOf(() =>
      actions.createEventAction(
        form({
          name: "Thursday dinner club",
          currency: "CAD",
          participantsJson: JSON.stringify([
            { mode: "account", userId: sam.id },
            { mode: "guest", name: "Jo" },
          ]),
        }),
      ),
    );
    expect(url).toMatch(/^\/e\//);

    const samRows = await rowsFor(sam.id);
    expect(samRows).toHaveLength(1);
    expect(samRows[0]).toMatchObject({ type: "added_to_tab", actorUserId: maya.id });
    expect(await rowsFor(maya.id)).toHaveLength(0);
    expect(emailsTo(maya)).toHaveLength(0);
    expect(emailsTo(sam)[0].subject).toBe('Maya added you to "Thursday dinner club"');
  });
});

describe.skipIf(!hasDb)("claims", () => {
  it("notifies the owner once, even when the same request is sent again", async () => {
    const { event, maya, sam, guest } = await setupClaimTab();
    await requestClaim(sam, event.shareToken, guest.id);
    await requestClaim(sam, event.shareToken, guest.id);

    const mayaRows = await rowsFor(maya.id);
    expect(mayaRows).toHaveLength(1);
    expect(mayaRows[0]).toMatchObject({ type: "claim_requested", actorUserId: sam.id });
    expect(emailsTo(maya)).toHaveLength(1);
    expect(emailsTo(maya)[0].subject).toBe('Sam asked to join "Tofino weekend" as "Sam"');
    expect(emailsTo(maya)[0].text).toContain(`/e/${event.shareToken}#claims`);
    expect(await rowsFor(sam.id)).toHaveLength(0);
  });

  it.each([
    ["approve", "claim_approved"],
    ["deny", "claim_denied"],
  ] as const)(
    "%s notifies the requester and marks the owner's notification read",
    async (decision, type) => {
      const { event, maya, sam, guest } = await setupClaimTab();
      await requestClaim(sam, event.shareToken, guest.id);
      const [claim] = await queries.getPendingClaims(event.id);
      await decideClaim(maya, event.shareToken, claim.id, decision);

      const samRows = await rowsFor(sam.id);
      expect(samRows).toHaveLength(1);
      expect(samRows[0]).toMatchObject({ type, claimId: claim.id, readAt: null });
      const [mayaRow] = await rowsFor(maya.id);
      expect(mayaRow.readAt).not.toBeNull();
      expect(emailsTo(sam)).toHaveLength(1);
      expect((await queries.getNotificationSummary(maya.id)).attentionCount).toBe(0);
    },
  );
});

describe.skipIf(!hasDb)("payments", () => {
  it("notifies only the linked person who didn't record it, with the amount", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    const result = await recordPayment(sam, event.shareToken, {
      toParticipantId: mayaP.id,
      amountCents: 2050,
    });
    expect(result).toEqual({ ok: true });

    expect(await rowsFor(sam.id)).toHaveLength(0);
    const [view] = await queries.getNotifications(maya.id);
    expect(view.payment).toEqual({
      amountCents: 2050,
      fromName: "Sam",
      toName: "Maya",
      direction: "to_you",
      actorIsCounterpart: true,
    });
    expect(emailsTo(sam)).toHaveLength(0);
    const [email] = emailsTo(maya);
    expect(email.subject).toBe('Sam paid you CA$20.50 in "Tofino weekend"');
    expect(email.text).toContain("Sam paid you CA$20.50.");
    expect(email.text).toContain(`/e/${event.shareToken}?view=settle`);
    expect(email.text).not.toContain("Recorded by");
  });

  it("says who recorded a guest's payment", async () => {
    const { event, maya, sam, joP, samP } = await setupTab();
    await recordPayment(maya, event.shareToken, {
      fromParticipantId: joP.id,
      toParticipantId: samP.id,
      amountCents: 1000,
    });
    expect(await rowsFor(maya.id)).toHaveLength(0);
    const [view] = await queries.getNotifications(sam.id);
    expect(view.payment).toMatchObject({ fromName: "Jo", actorIsCounterpart: false });
    expect(emailsTo(sam)[0].text).toContain("Jo paid you CA$10.00.\nRecorded by Maya.");
  });

  it("keeps the row, the payment, and the result when the email is rejected", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    sendEmailMock.mockRejectedValue(new Error("provider down"));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await recordPayment(sam, event.shareToken, {
      toParticipantId: mayaP.id,
      amountCents: 500,
    });
    errors.mockRestore();
    expect(result).toEqual({ ok: true });
    expect(await queries.getPaymentsForEvent(event.id)).toHaveLength(1);
    expect(await rowsFor(maya.id)).toHaveLength(1);
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
  });

  it("removes the notifications with the payment, and with the tab", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 700 });
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 800 });
    expect(await rowsFor(maya.id)).toHaveLength(2);

    const [newest] = await queries.getPaymentsForEvent(event.id);
    expect(await actions.deletePaymentAction(event.shareToken, newest.id)).toEqual({ ok: true });
    expect(await rowsFor(maya.id)).toHaveLength(1);

    session.userId = maya.id;
    await redirectOf(() => actions.deleteEventAction(event.shareToken));
    expect(await rowsFor(maya.id)).toHaveLength(0);
  });
});

describe.skipIf(!hasDb)("preferences", () => {
  it("uses the defaults when nothing is saved", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 100 });
    expect(await rowsFor(maya.id)).toHaveLength(1);
    expect(emailsTo(maya)).toHaveLength(1);
  });

  it("with in-app off, writes no row but still emails", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    await setPrefs(maya, "payments", { inApp: false, email: true });
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 100 });
    expect(await rowsFor(maya.id)).toHaveLength(0);
    expect(emailsTo(maya)).toHaveLength(1);
  });

  it("with email off, writes the row but sends nothing", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    await setPrefs(maya, "payments", { inApp: true, email: false });
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 100 });
    expect(await rowsFor(maya.id)).toHaveLength(1);
    expect(emailsTo(maya)).toHaveLength(0);
  });

  it("with both off, does neither, and the claim still goes through", async () => {
    const { event, maya, sam, guest } = await setupClaimTab();
    await setPrefs(sam, "claim_answers", { inApp: false, email: false });
    await requestClaim(sam, event.shareToken, guest.id);
    const [claim] = await queries.getPendingClaims(event.id);
    await decideClaim(maya, event.shareToken, claim.id, "approve");
    expect(await rowsFor(sam.id)).toHaveLength(0);
    expect(emailsTo(sam)).toHaveLength(0);
    const detail = await queries.getEventByToken(event.shareToken);
    expect(detail!.participants.find((p) => p.id === guest.id)?.userId).toBe(sam.id);
  });

  it("switches approved and denied claims together", async () => {
    const { event, maya, sam, guest } = await setupClaimTab();
    await setPrefs(sam, "claim_answers", { inApp: true, email: false });
    await requestClaim(sam, event.shareToken, guest.id);
    const [claim] = await queries.getPendingClaims(event.id);
    await decideClaim(maya, event.shareToken, claim.id, "deny");
    expect(await rowsFor(sam.id)).toHaveLength(1);
    expect(emailsTo(sam)).toHaveLength(0);
  });

  it("leaves existing notifications alone when a channel is turned off", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 100 });
    await setPrefs(maya, "payments", { inApp: false, email: false });
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 200 });
    const summary = await queries.getNotificationSummary(maya.id);
    expect(summary.attentionCount).toBe(1);
    expect(summary.latest).toHaveLength(1);
  });
});

describe.skipIf(!hasDb)("reading notifications", () => {
  it("counts unread notifications and read claims still waiting", async () => {
    const { event, maya, sam, guest } = await setupClaimTab();
    await requestClaim(sam, event.shareToken, guest.id);
    const [claimRow] = await rowsFor(maya.id);
    await dbModule.db
      .update(schema.notifications)
      .set({ readAt: new Date() })
      .where(eq(schema.notifications.id, claimRow.id));
    // Two unread payments on another tab Maya is on.
    const other = await setupTab();
    await dbModule.db
      .insert(schema.participants)
      .values({ eventId: other.event.id, name: "Maya too", userId: maya.id });
    const [mayaToo] = (await queries.getEventByToken(other.event.shareToken))!.participants.filter(
      (p) => p.userId === maya.id,
    );
    for (const amountCents of [100, 200]) {
      await recordPayment(other.sam, other.event.shareToken, {
        toParticipantId: mayaToo.id,
        amountCents,
      });
    }

    const summary = await queries.getNotificationSummary(maya.id);
    expect(summary.attentionCount).toBe(3);
    expect(summary.unreadCount).toBe(2);
    const waiting = summary.latest.find((n) => n.type === "claim_requested");
    expect(waiting).toMatchObject({ read: true, waiting: true, guestName: "Sam" });
  });

  it("stops waiting once the claim is decided", async () => {
    const { event, maya, sam, guest } = await setupClaimTab();
    await requestClaim(sam, event.shareToken, guest.id);
    await dbModule.db
      .update(schema.participantClaims)
      .set({ status: "denied", decidedAt: new Date() })
      .where(eq(schema.participantClaims.participantId, guest.id));
    const [view] = await queries.getNotifications(maya.id);
    expect(view).toMatchObject({ waiting: false, read: false });
  });

  it("stops waiting on the old owner once the tab is handed over", async () => {
    const { event, maya, sam, guest } = await setupClaimTab();
    const priya = await seedUser("Priya");
    const [priyaP] = await dbModule.db
      .insert(schema.participants)
      .values({ eventId: event.id, name: "Priya", userId: priya.id })
      .returning();
    await requestClaim(sam, event.shareToken, guest.id);
    const [row] = await rowsFor(maya.id);
    await lib.markAllNotificationsRead(maya.id);
    expect((await queries.getNotificationSummary(maya.id)).attentionCount).toBe(1);

    session.userId = maya.id;
    await redirectOf(() =>
      actions.transferOwnershipAction(form({ token: event.shareToken, participantId: priyaP.id })),
    );
    const summary = await queries.getNotificationSummary(maya.id);
    expect(summary.attentionCount).toBe(0);
    expect(summary.latest.find((n) => n.id === row.id)?.waiting).toBe(false);
  });

  it("lists newest first, caps the list, and shows only the user's own", async () => {
    const { event, maya, sam } = await setupTab();
    const base = Date.now() - 60_000;
    await dbModule.db.insert(schema.notifications).values(
      Array.from({ length: 7 }, (_, i) => ({
        userId: maya.id,
        type: "added_to_tab" as const,
        eventId: event.id,
        actorUserId: sam.id,
        createdAt: new Date(base + i * 1000),
      })),
    );
    await dbModule.db.insert(schema.notifications).values({
      userId: sam.id,
      type: "added_to_tab",
      eventId: event.id,
      actorUserId: maya.id,
    });

    const all = await queries.getNotifications(maya.id);
    expect(all).toHaveLength(7);
    const times = all.map((n) => n.createdAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(await queries.getNotifications(maya.id, 3)).toHaveLength(3);
    const summary = await queries.getNotificationSummary(maya.id);
    expect(summary.latest).toHaveLength(5);
    expect(summary.latest[0].id).toBe(all[0].id);
    expect(summary.attentionCount).toBe(7);
    expect(all.every((n) => n.actorName === "Sam")).toBe(true);
  });

  it("shows the live amount, tab name, and a missing actor", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 2050 });
    const [payment] = await queries.getPaymentsForEvent(event.id);
    session.userId = sam.id;
    await actions.updatePaymentAction(event.shareToken, payment.id, { amountCents: 2000 });
    await dbModule.db
      .update(schema.events)
      .set({ name: "Tofino 2026" })
      .where(eq(schema.events.id, event.id));

    let [view] = await queries.getNotifications(maya.id);
    expect(view.payment?.amountCents).toBe(2000);
    expect(view.tab?.name).toBe("Tofino 2026");
    expect(await rowsFor(maya.id)).toHaveLength(1);

    await dbModule.db.delete(schema.users).where(eq(schema.users.id, sam.id));
    [view] = await queries.getNotifications(maya.id);
    expect(view.actorName).toBeNull();
  });
});

describe.skipIf(!hasDb)("opening notifications", () => {
  it("marks it read and lands on the right part of the tab", async () => {
    const { event, maya, sam, guest } = await setupClaimTab();
    await requestClaim(sam, event.shareToken, guest.id);
    const [row] = await rowsFor(maya.id);
    session.userId = maya.id;
    const target = await redirectOf(() =>
      notificationActions.openNotificationAction(form({ id: row.id })),
    );
    expect(target).toBe(`/e/${event.shareToken}#claims`);
    const [after] = await rowsFor(maya.id);
    expect(after.readAt).not.toBeNull();
    // Read but undecided: still waiting.
    expect((await queries.getNotificationSummary(maya.id)).attentionCount).toBe(1);

    const tab = await setupTab();
    await recordPayment(tab.sam, tab.event.shareToken, {
      toParticipantId: tab.mayaP.id,
      amountCents: 100,
    });
    const [paymentRow] = await rowsFor(tab.maya.id);
    session.userId = tab.maya.id;
    expect(
      await redirectOf(() =>
        notificationActions.openNotificationAction(form({ id: paymentRow.id })),
      ),
    ).toBe(`/e/${tab.event.shareToken}?view=settle`);
  });

  it("leaves another user's notification unread", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 100 });
    const [row] = await rowsFor(maya.id);
    session.userId = sam.id;
    expect(
      await redirectOf(() => notificationActions.openNotificationAction(form({ id: row.id }))),
    ).toBe("/notifications");
    expect((await rowsFor(maya.id))[0].readAt).toBeNull();
  });

  it("mark all read leaves a pending claim waiting", async () => {
    const { event, maya, sam, guest } = await setupClaimTab();
    await requestClaim(sam, event.shareToken, guest.id);
    const tab = await setupTab();
    await dbModule.db
      .insert(schema.participants)
      .values({ eventId: tab.event.id, name: "Maya 2", userId: maya.id });
    const mayaP2 = (await queries.getEventByToken(tab.event.shareToken))!.participants.find(
      (p) => p.userId === maya.id,
    )!;
    for (const amountCents of [100, 200]) {
      await recordPayment(tab.sam, tab.event.shareToken, {
        toParticipantId: mayaP2.id,
        amountCents,
      });
    }
    expect((await queries.getNotificationSummary(maya.id)).attentionCount).toBe(3);

    session.userId = maya.id;
    expect(
      await redirectOf(() =>
        notificationActions.markAllNotificationsReadAction(form({ returnTo: "//evil.test" })),
      ),
    ).toBe("/notifications");
    const summary = await queries.getNotificationSummary(maya.id);
    expect(summary).toMatchObject({ attentionCount: 1, unreadCount: 0 });
    expect(
      await dbModule.db
        .select()
        .from(schema.notifications)
        .where(
          and(
            eq(schema.notifications.userId, maya.id),
            eq(schema.notifications.type, "claim_requested"),
          ),
        ),
    ).toHaveLength(1);
    expect(
      await redirectOf(() =>
        notificationActions.markAllNotificationsReadAction(form({ returnTo: "/tabs" })),
      ),
    ).toBe("/tabs");
  });

  it("sends a signed-out visitor to sign in", async () => {
    session.userId = 0;
    expect(
      await redirectOf(() => notificationActions.openNotificationAction(form({ id: 1 }))),
    ).toBe("/signin?next=/notifications");
  });
});

describe.skipIf(!hasDb)("release notifications", () => {
  /** A release recorded directly, with one notification for `user` (no fan-out to other files' users). */
  async function releaseFor(user: User, version: string) {
    const [release] = await dbModule.db
      .insert(schema.releases)
      .values({ version, announcedAt: new Date() })
      .returning();
    const [row] = await dbModule.db
      .insert(schema.notifications)
      .values({ userId: user.id, type: "release", releaseId: release.id })
      .returning();
    return { release, row };
  }

  it("is listed and counted with no tab, beside tab notifications that read the same", async () => {
    const { event, maya, sam, mayaP } = await setupTab();
    await recordPayment(sam, event.shareToken, { toParticipantId: mayaP.id, amountCents: 2050 });
    const version = `9.${seq}.0-nt${run}`;
    const { release } = await releaseFor(maya, version);

    const summary = await queries.getNotificationSummary(maya.id);
    expect(summary).toMatchObject({ attentionCount: 2, unreadCount: 2 });
    const [releaseView, paymentView] = await queries.getNotifications(maya.id);
    expect(releaseView).toMatchObject({
      type: "release",
      tab: null,
      actorName: null,
      waiting: false,
      read: false,
      release: { version, announcedAt: release.announcedAt },
    });
    expect(paymentView).toMatchObject({
      type: "payment_recorded",
      tab: { name: "Tofino weekend", shareToken: event.shareToken, currency: "CAD" },
      payment: { amountCents: 2050, direction: "to_you" },
    });
  });

  it("opens at its release on What's new and marks it read", async () => {
    const maya = await seedUser("Maya");
    const version = `9.${seq}.1-nt${run}`;
    const { row } = await releaseFor(maya, version);
    session.userId = maya.id;
    expect(
      await redirectOf(() => notificationActions.openNotificationAction(form({ id: row.id }))),
    ).toBe(`/whats-new#release-${version.replace(/[^0-9A-Za-z-]/g, "-")}`);
    expect((await rowsFor(maya.id))[0].readAt).not.toBeNull();
    expect((await queries.getNotificationSummary(maya.id)).unreadCount).toBe(0);
  });

  it("is covered by mark all read", async () => {
    const maya = await seedUser("Maya");
    await releaseFor(maya, `9.${seq}.2-nt${run}`);
    expect((await queries.getNotificationSummary(maya.id)).attentionCount).toBe(1);
    session.userId = maya.id;
    await redirectOf(() => notificationActions.markAllNotificationsReadAction(form({})));
    expect(await queries.getNotificationSummary(maya.id)).toMatchObject({
      attentionCount: 0,
      unreadCount: 0,
    });
  });

  it("lists announced releases newest first", async () => {
    const older = `9.${seq}.3-nt${run}`;
    const newer = `9.${seq}.4-nt${run}`;
    await dbModule.db.insert(schema.releases).values([
      { version: older, announcedAt: new Date("2030-01-01T00:00:00Z") },
      { version: newer, announcedAt: new Date("2030-01-02T00:00:00Z") },
    ]);
    const listed = (await queries.getAnnouncedReleases()).map((r) => r.version);
    expect(listed.indexOf(newer)).toBeGreaterThanOrEqual(0);
    expect(listed.indexOf(newer)).toBeLessThan(listed.indexOf(older));
  });
});
