import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { computeNetBalances } from "@/lib/ledger";
import { toLedgerExpenses } from "@/lib/ledger-input";
import { hasDb } from "./test-db";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => jar.set(name, value),
    delete: (name: string) => jar.delete(name),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock("@/lib/email", () => ({ sendEmail: async () => true }));

type User = { id: number; email: string; username: string; displayName: string };

const session = vi.hoisted(() => ({ user: null as User | null }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  requireSession: async () => session.user,
  getSessionUser: async () => session.user,
}));

let db: (typeof import("@/db"))["db"];
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");
let people: typeof import("@/lib/participants");
let auth: typeof import("@/lib/auth");
let authActions: typeof import("@/lib/auth-actions");
let verify: typeof import("@/app/auth/verify/route");
let seq = 0;

beforeAll(async () => {
  if (!hasDb) return;
  const dbModule = await import("@/db");
  await dbModule.runMigrations();
  db = dbModule.db;
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  people = await import("@/lib/participants");
  auth = await import("@/lib/auth");
  authActions = await import("@/lib/auth-actions");
  verify = await import("@/app/auth/verify/route");
});

async function seedUser(displayName: string): Promise<User> {
  const username = `invt_${displayName.toLowerCase()}_${++seq}`;
  const [user] = await db
    .insert(schema.users)
    .values({ email: `${username}@invitations.test`, username, displayName })
    .returning();
  return user;
}

let maya: User;
let sam: User;
beforeEach(async () => {
  if (!hasDb) return;
  maya = await seedUser("Maya");
  sam = await seedUser("Sam");
});

/** Maya's tab, with Maya linked and the given guests after her. */
async function newTab(guests: string[] = []) {
  const { event } = await queries.createEventRecord("Tofino weekend", [], maya.id);
  await people.addCreator(event.id, maya);
  for (const name of guests) await people.addParticipant(event.id, { mode: "guest", name });
  return { id: event.id, token: event.shareToken };
}

const everyone = async (token: string) => (await queries.getEventByToken(token))!.participants;

function form(fields: Record<string, string | number>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, String(value));
  return data;
}

function add(as: User, token: string, entry: unknown) {
  session.user = as;
  return actions.addParticipantsAction(form({ token, entries: JSON.stringify([entry]) }));
}

const asAccount = (user: User) => ({ mode: "account" as const, userId: user.id });
const byEmail = (user: User) => ({
  mode: "invite" as const,
  name: user.displayName,
  email: user.email,
});

const invitesReceived = (user: User) =>
  db
    .select()
    .from(schema.notifications)
    .where(
      and(eq(schema.notifications.userId, user.id), eq(schema.notifications.type, "added_to_tab")),
    );

describe.skipIf(!hasDb)("inviting an account", () => {
  it("leaves it off the tab, with no access and no /tabs row, and notifies its owner", async () => {
    const tab = await newTab();
    await add(maya, tab.token, asAccount(sam));

    const invited = (await everyone(tab.token))[1];
    expect(invited).toMatchObject({ name: "Sam", userId: null, invitedUserId: sam.id });
    expect(people.participantState(invited)).toBe("invited");
    expect(await queries.getParticipatingEvents(sam.id)).toEqual([]);
    expect(await invitesReceived(sam)).toHaveLength(1);
    await expect(add(sam, tab.token, { mode: "guest", name: "Zoe" })).rejects.toThrow(
      "addError=not_on_tab",
    );
  });

  it("links the creator at once and ignores the creator among the people picked", async () => {
    session.user = maya;
    const submit = actions.createEventAction(
      form({
        name: "Dinner club",
        currency: "CAD",
        participantsJson: JSON.stringify([asAccount(maya), asAccount(sam)]),
      }),
    );
    const { message } = (await submit.catch((e) => e)) as Error;
    const token = /^NEXT_REDIRECT:\/e\/([\w-]+)$/.exec(message)![1];

    expect(await everyone(token)).toMatchObject([
      { userId: null, invitedUserId: sam.id },
      { userId: maya.id, invitedUserId: null },
    ]);
    expect(await invitesReceived(sam)).toHaveLength(1);
    expect(await invitesReceived(maya)).toEqual([]);
  });

  it("refuses an account that is already linked or invited", async () => {
    const tab = await newTab();
    await add(maya, tab.token, asAccount(sam));
    for (const user of [maya, sam]) {
      await expect(add(maya, tab.token, asAccount(user))).rejects.toThrow(
        "addError=account_already_in_event",
      );
    }
    expect(await everyone(tab.token)).toHaveLength(2);
  });

  it("refuses an account and its email together, in either order", async () => {
    for (const [first, second] of [
      [asAccount(sam), byEmail(sam)],
      [byEmail(sam), asAccount(sam)],
    ]) {
      const tab = await newTab();
      await add(maya, tab.token, first);
      await expect(add(maya, tab.token, second)).rejects.toThrow(
        "addError=account_already_in_event",
      );
      expect(await everyone(tab.token)).toHaveLength(2);
    }
  });

  it("doesn't tell whose address a linked account has", async () => {
    const tab = await newTab();
    await people.addCreator(tab.id, sam);
    await add(maya, tab.token, byEmail(sam));
    expect(await everyone(tab.token)).toHaveLength(3);
  });
});

describe.skipIf(!hasDb)("finding a person's invitations", () => {
  it("lists their unanswered ones by account and by email, newest first", async () => {
    const [first, second, guestOnly] = [await newTab(), await newTab(), await newTab()];
    await add(maya, first.token, asAccount(sam));
    await add(maya, second.token, byEmail(sam));
    await add(maya, guestOnly.token, { ...byEmail(sam), mode: "guest" });

    expect(await queries.getPendingInvitations(sam)).toEqual([
      { name: "Tofino weekend", shareToken: second.token },
      { name: "Tofino weekend", shareToken: first.token },
    ]);
    expect(await queries.getPendingInvitations(maya)).toEqual([]);

    await answer(sam, first.token, (await everyone(first.token))[1].id);
    await answer(sam, second.token, (await everyone(second.token))[1].id, "decline");
    expect(await queries.getPendingInvitations(sam)).toEqual([]);
  });

  it("matches the same participants in SQL and in code", async () => {
    const tab = await newTab(["Gus"]);
    const priya = await seedUser("Priya");
    await add(maya, tab.token, asAccount(sam));
    await add(maya, tab.token, byEmail(priya));
    const all = await everyone(tab.token);
    for (const user of [maya, sam, priya]) {
      const inSql = await db
        .select({ id: schema.participants.id })
        .from(schema.participants)
        .where(and(eq(schema.participants.eventId, tab.id), people.invitationFor(user)));
      const inCode = all.filter((p) => people.isInvitationFor(p, user)).map(({ id }) => ({ id }));
      expect(inSql).toEqual(inCode);
      expect(inCode).toHaveLength(user === maya ? 0 : 1);
    }
  });
});

type Answer = "accept" | "decline";

function answer(as: User, token: string, participantId: number, how: Answer = "accept") {
  session.user = as;
  const action = how === "accept" ? actions.acceptInviteAction : actions.declineInviteAction;
  return action(form({ token, participantId }));
}

/** Maya pays `totalCents` for one item shared by `participantIds`. */
async function buy(token: string, payerId: number, totalCents: number, participantIds: number[]) {
  session.user = maya;
  const saved = await actions.saveExpenseAction(token, {
    payerId,
    description: "Dinner",
    taxCents: 0,
    tipCents: 0,
    totalCents,
    splitMode: "itemized",
    leftover: "proportional",
    items: [{ name: "Soup", amountCents: totalCents, participantIds }],
    shares: [],
  });
  expect(saved).toEqual({ ok: true });
}

/** What each person is owed (positive) or owes, by participant id. */
async function balances(tab: { id: number; token: string }) {
  const expenses = toLedgerExpenses(await queries.getExpenses(tab.id));
  return Object.fromEntries(computeNetBalances(await everyone(tab.token), expenses));
}

const GUEST = { userId: null, invitedUserId: null, email: null, invitedAt: null };

describe.skipIf(!hasDb)("answering an invitation", () => {
  it.each(["account", "email"])("accepts one sent to the %s, keeping the money", async (how) => {
    const tab = await newTab();
    await add(maya, tab.token, how === "account" ? asAccount(sam) : byEmail(sam));
    const [mayaP, samP] = await everyone(tab.token);
    await buy(tab.token, mayaP.id, 1250, [samP.id]);
    const before = await balances(tab);
    expect(before).toEqual({ [mayaP.id]: 1250, [samP.id]: -1250 });

    await answer(sam, tab.token, samP.id);
    await answer(sam, tab.token, samP.id); // a double submit

    expect((await everyone(tab.token))[1]).toMatchObject({ ...GUEST, id: samP.id, userId: sam.id });
    expect(await balances(tab)).toEqual(before);
    expect(await queries.getParticipatingEvents(sam.id)).toHaveLength(1);
    await add(sam, tab.token, { mode: "guest", name: "Zoe" });
  });

  it.each(["account", "email"])("declines one sent to the %s, leaving a guest", async (how) => {
    const tab = await newTab();
    await add(maya, tab.token, how === "account" ? asAccount(sam) : byEmail(sam));
    const [mayaP, samP] = await everyone(tab.token);
    await buy(tab.token, mayaP.id, 1250, [samP.id]);

    await answer(sam, tab.token, samP.id, "decline");

    expect((await everyone(tab.token))[1]).toMatchObject({ ...GUEST, name: "Sam" });
    expect(await balances(tab)).toEqual({ [mayaP.id]: 1250, [samP.id]: -1250 });
    await expect(answer(sam, tab.token, samP.id)).rejects.toThrow("inviteError=invitation_closed");
  });

  it("changes nothing for anyone else, or through another tab", async () => {
    const [tab, other] = [await newTab(["Gus"]), await newTab()];
    await add(maya, tab.token, asAccount(sam));
    const priya = await seedUser("Priya");
    await add(maya, tab.token, byEmail(priya));
    const before = await everyone(tab.token);
    const [, gus, samP, priyaP] = before;
    const eve = await seedUser("Eve");

    for (const target of [gus, samP, priyaP]) {
      await expect(answer(eve, tab.token, target.id)).rejects.toThrow("invitation_closed");
      await answer(eve, tab.token, target.id, "decline");
    }
    await expect(answer(sam, other.token, samP.id)).rejects.toThrow("invitation_closed");
    await answer(sam, other.token, samP.id, "decline");
    expect(await everyone(tab.token)).toEqual(before);
  });

  it("won't put one account on the tab twice", async () => {
    const tab = await newTab();
    await people.addCreator(tab.id, sam);
    await add(maya, tab.token, byEmail(sam));
    const invitation = (await everyone(tab.token))[2];
    await expect(answer(sam, tab.token, invitation.id)).rejects.toThrow(
      "inviteError=already_participate",
    );
    expect((await everyone(tab.token))[2]).toEqual(invitation);
  });

  it("links one of two invitations accepted at once and retires the other", async () => {
    const tab = await newTab();
    // Only possible from two adds at once: the second add is refused otherwise.
    const invitedAt = new Date();
    const invitations = await db
      .insert(schema.participants)
      .values([
        { eventId: tab.id, name: "Sam", invitedUserId: sam.id, invitedAt },
        { eventId: tab.id, name: "Sammy", email: sam.email, invitedAt },
      ])
      .returning();

    const results = await Promise.allSettled(invitations.map((p) => answer(sam, tab.token, p.id)));

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const refused = results.find((r) => r.status === "rejected")!;
    expect(String(refused.reason)).toContain("inviteError=already_participate");
    const after = (await everyone(tab.token)).slice(1);
    expect(after.filter((p) => p.userId === sam.id)).toHaveLength(1);
    expect(after.filter((p) => people.participantState(p) === "guest")).toHaveLength(1);
  });

  it("splits 1001 cents the same before and after accepting", async () => {
    const tab = await newTab();
    await add(maya, tab.token, asAccount(sam));
    const [mayaP, samP] = await everyone(tab.token);
    await buy(tab.token, mayaP.id, 1001, [samP.id, mayaP.id]);
    const before = await balances(tab);
    // Maya comes first on the tab, so has 501 of the 1001 and Sam 500.
    expect(before).toEqual({ [mayaP.id]: 500, [samP.id]: -500 });

    await answer(sam, tab.token, samP.id);
    expect(await balances(tab)).toEqual(before);
  });
});

describe.skipIf(!hasDb)("claims beside invitations", () => {
  const claim = (as: User, token: string, participantId: number) => {
    session.user = as;
    return actions.requestClaimAction(form({ token, participantId }));
  };
  const approve = (token: string, claimId: number) => {
    session.user = maya;
    return actions.decideClaimAction(form({ token, claimId, decision: "approve" }));
  };

  it("refuses a claim on an invited participant, when requested and when approved", async () => {
    const tab = await newTab();
    await add(maya, tab.token, asAccount(sam));
    await add(maya, tab.token, byEmail(await seedUser("Priya")));
    const before = await everyone(tab.token);
    const eve = await seedUser("Eve");
    for (const { id } of before.slice(1)) {
      await expect(claim(eve, tab.token, id)).rejects.toThrow("claimError=cannot_claim");
      expect(await queries.getPendingClaims(tab.id)).toEqual([]);

      // One left from before invited people couldn't be claimed.
      const [old] = await db
        .insert(schema.participantClaims)
        .values({ participantId: id, requesterUserId: eve.id })
        .returning();
      await expect(approve(tab.token, old.id)).rejects.toThrow("claimError=cannot_claim");
      expect(await queries.getPendingClaims(tab.id)).toHaveLength(1);
      await db.delete(schema.participantClaims).where(eq(schema.participantClaims.id, old.id));
    }
    expect(await everyone(tab.token)).toEqual(before);
  });

  it.each(["account", "email"])(
    "retires an %s invitation when a claim is approved",
    async (how) => {
      const tab = await newTab(["B"]);
      await add(maya, tab.token, how === "account" ? asAccount(sam) : byEmail(sam));
      const [mayaP, b, a] = await everyone(tab.token);
      await buy(tab.token, mayaP.id, 1250, [a.id]);
      const before = await balances(tab);

      await claim(sam, tab.token, b.id);
      const [pending] = await queries.getPendingClaims(tab.id);
      await approve(tab.token, pending.id);

      const [, bAfter, aAfter] = await everyone(tab.token);
      expect(bAfter.userId).toBe(sam.id);
      expect(aAfter).toMatchObject({ ...GUEST, name: "Sam" });
      expect(await balances(tab)).toEqual(before);
    },
  );
});

describe.skipIf(!hasDb)("signing in with an invited email", () => {
  /** Where the page or action sent the browser. */
  async function landing(run: Promise<unknown>) {
    const { message } = (await run.catch((e) => e)) as Error;
    return message.replace(/^NEXT_REDIRECT:/, "");
  }
  const follow = (loginToken: string) =>
    landing(verify.GET(new Request(`https://tab.test/auth/verify?token=${loginToken}`)));

  it("follows the link to the tab without linking", async () => {
    const tab = await newTab();
    await add(maya, tab.token, byEmail(sam));
    const invitation = (await everyone(tab.token))[1];
    jar.clear();

    const token = await auth.createLoginToken(sam.email, invitation.id);
    expect(await follow(token)).toBe(`/e/${tab.token}`);
    expect(jar.has("tab_session")).toBe(true);
    expect((await everyone(tab.token))[1]).toEqual(invitation);
  });

  it("creates the account through signup without linking", async () => {
    const tab = await newTab();
    const email = `invt_new_${++seq}@invitations.test`;
    await add(maya, tab.token, { mode: "invite", name: "Lee", email });
    const invitation = (await everyone(tab.token))[1];
    jar.clear();

    const token = await auth.createLoginToken(email, invitation.id);
    expect(await follow(token)).toContain("/auth/signup");
    const path = `/e/${tab.token}`;
    const fields = { username: `invt_lee_${++seq}`, displayName: "Lee", next: path };
    expect(await landing(authActions.completeSignUpAction(null, form(fields)))).toBe(path);
    expect((await everyone(tab.token))[1]).toEqual(invitation);

    const [lee] = await db.select().from(schema.users).where(eq(schema.users.email, email));
    await answer(lee, tab.token, invitation.id);
    expect((await everyone(tab.token))[1].userId).toBe(lee.id);
  });
});
