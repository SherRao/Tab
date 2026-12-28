import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";
import { toLedgerExpenses } from "@/lib/ledger-input";
import { eq } from "drizzle-orm";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirectMock(url) }));

const sendEmailMock = vi.fn().mockResolvedValue(true);
vi.mock("@/lib/email", () => ({ sendEmail: (...args: unknown[]) => sendEmailMock(...args) }));

// Mutable signed-in identity so tests can act as different users.
let currentUser = { id: 0, email: "", username: "", displayName: "" };
let ownerUserId = 0;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    requireSession: async () => ({ ...currentUser }),
    getSessionUser: async () => (currentUser.id ? { ...currentUser } : null),
  };
});

let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");
let participantsLib: typeof import("@/lib/participants");
let dbModule: typeof import("@/db");

function addForm(token: string, entry: unknown) {
  const form = new FormData();
  form.set("token", token);
  form.set("entries", JSON.stringify([entry].flat()));
  return form;
}

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  const schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  participantsLib = await import("@/lib/participants");

  for (const u of [
    { email: "owner@test.dev", username: "ownertest", displayName: "Owner" },
    { email: "friend@test.dev", username: "friendtest", displayName: "Friend" },
    { email: "rival@test.dev", username: "rivaltest", displayName: "Rival" },
  ]) {
    const [row] = await dbModule.db.insert(schema.users).values(u).returning();
    if (u.username === "ownertest") currentUser.id = ownerUserId = row.id;
  }
});

describe.skipIf(!hasDb)("accounts and participants flow", () => {
  it("creates an owned event with mixed participant states", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Accounts Trip",
      [
        { mode: "guest", name: "Dana" },
        { mode: "invite", name: "Carl", email: "carl@test.dev" },
      ],
      currentUser.id,
    );
    expect(event.ownerId).toBe(currentUser.id);
    expect(participants).toHaveLength(2);
    expect(participants[0]).toMatchObject({ name: "Dana", userId: null, email: null });
    expect(participants[1]).toMatchObject({
      name: "Carl",
      email: "carl@test.dev",
      userId: null,
    });
    expect(participants[1].invitedAt).not.toBeNull();
  });

  it("creates no tab when one of the people is rejected", async () => {
    const schema = await import("@/db/schema");
    const tabsNamed = (name: string) =>
      dbModule.db.select().from(schema.events).where(eq(schema.events.name, name));
    sendEmailMock.mockClear();

    const form = new FormData();
    form.set("name", "Rejected Trip");
    form.set("currency", "CAD");
    const twice = { mode: "invite", name: "Carl", email: "carl-twice@test.dev" };
    form.set("participantsJson", JSON.stringify([twice, twice]));
    await expect(actions.createEventAction(form)).rejects.toThrow("NEXT_REDIRECT:/create?error=1");

    expect(await tabsNamed("Rejected Trip")).toHaveLength(0);
    expect(
      await dbModule.db
        .select()
        .from(schema.participants)
        .where(eq(schema.participants.email, twice.email)),
    ).toHaveLength(0);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("adds an account-backed participant only via explicit selection", async () => {
    const { event } = await queries.createEventRecord("Search Event", ["A", "B"], currentUser.id);

    // Explicit selection invites the account.
    await actions.addParticipantsAction(
      addForm(event.shareToken, { mode: "account", userId: currentUser.id }),
    );
    let detail = await queries.getEventByToken(event.shareToken);
    expect(detail!.participants.at(-1)).toMatchObject({
      userId: null,
      invitedUserId: currentUser.id,
    });

    // Re-adding the same account is refused.
    redirectMock.mockClear();
    await expect(
      actions.addParticipantsAction(
        addForm(event.shareToken, { mode: "account", userId: currentUser.id }),
      ),
    ).rejects.toThrow(/addError=/);

    // Typed-but-unselected text never names an account.
    await actions.addParticipantsAction(
      addForm(event.shareToken, {
        mode: "guest",
        name: "ownertest",
      }),
    );
    detail = await queries.getEventByToken(event.shareToken);
    const ghosts = detail!.participants.filter(
      (p) => p.name === "ownertest" && p.invitedUserId == null,
    );
    expect(ghosts).toHaveLength(1);
  });

  describe("account search and suggestions", () => {
    type Account = { id: number; email: string; username: string; displayName: string };
    let viewer: Account;
    let route: typeof import("@/app/api/accounts/search/route");

    /** Usernames start with `srch_`, so other files' accounts never match. */
    async function seed(username: string, displayName: string): Promise<Account> {
      const { users } = await import("@/db/schema");
      const [row] = await dbModule.db
        .insert(users)
        .values({ email: `${username}@srch-mail.dev`, username, displayName })
        .returning();
      return row;
    }

    /** A tab with these accounts linked, created on the given day of 2020. */
    async function tab(people: Account[], day: number) {
      const { events } = await import("@/db/schema");
      const { event, participants } = await queries.createEventRecord(
        "Search Tab",
        [
          { mode: "guest", name: "Zorblax Guest" },
          { mode: "invite", name: "Zorblax Invited", email: `zorblax${day}@srch-mail.dev` },
        ],
        people[0].id,
      );
      for (const person of people) await participantsLib.addCreator(event.id, person);
      await dbModule.db
        .update(events)
        .set({ createdAt: new Date(Date.UTC(2020, 0, day)) })
        .where(eq(events.id, event.id));
      return { guest: participants.find((p) => p.name === "Zorblax Guest")! };
    }

    const found = async (query: string, as = viewer) =>
      (await participantsLib.searchAccounts(as.id, query)).map((a) => a.username);

    /** Calls the route signed in as `as`; an id of 0 is signed out. */
    async function get(q: string, as = viewer) {
      const before = currentUser;
      currentUser = as;
      try {
        const url = `http://test.dev/api/accounts/search?q=${encodeURIComponent(q)}`;
        return await route.GET(new Request(url));
      } finally {
        currentUser = before;
      }
    }

    beforeAll(async () => {
      route = await import("@/app/api/accounts/search/route");
      viewer = await seed("srch_viewer", "Quillon Viewer");
      const john = await seed("srch_pal_a", "Jöhnquil Vandermeer");
      const often = await seed("srch_pal_b", "Quillon Oftentimes");
      const recent = await seed("srch_pal_c", "Quillon Recent");
      const tied = await seed("srch_pal_d", "Quillon Tied");
      await seed("srch_stranger", "Priyanka Johnquil-Shahzadeh");
      await seed("srch_under__score", "Underscore");
      await tab([viewer, often, tied, john], 1);
      await tab([viewer, often], 2);
      await tab([viewer, recent], 3);
    });

    it("finds a whole email, shared tab or not, and never part of one", async () => {
      expect(await found("SRCH_pal_a@srch-mail.dev")).toEqual(["srch_pal_a"]);
      expect(await found("srch_stranger@srch-mail.dev")).toEqual(["srch_stranger"]);
      for (const part of ["srch-mail", "srch-mail.dev", "srch_pal_a@", "srch_pal_a@srch-mail"]) {
        expect(await found(part), part).toEqual([]);
      }
    });

    it("matches a stranger by part of a username or the start of a word in their name", async () => {
      for (const query of ["ch_strang", "PRIYANKA", "johnquil-sh", "shahz", "@h_stranger"]) {
        expect(await found(query), query).toContain("srch_stranger");
      }
      for (const query of ["ahzadeh", "priyakna", "@shahz"]) {
        expect(await found(query), query).not.toContain("srch_stranger");
      }
    });

    it("matches wildcard characters literally", async () => {
      const underscores = await found("__");
      expect(underscores).toContain("srch_under__score");
      expect(underscores).not.toContain("srch_stranger");
      expect(underscores).not.toContain("srch_pal_a");
      expect(await found("srch%stranger")).toEqual([]);
      expect(await found("srch\\_stranger")).toEqual([]);
    });

    it("forgives typos and accents only for people who share a tab, listed first", async () => {
      expect(await found("jonhquil")).toEqual(["srch_pal_a"]);
      expect(await found("ermeer")).toEqual(["srch_pal_a"]);
      expect(await found("johnquil")).toEqual(["srch_pal_a", "srch_stranger"]);
    });

    it("never returns the searcher", async () => {
      expect(await found("srch_viewer")).toEqual([]);
      expect(await found("srch_viewer@srch-mail.dev")).toEqual([]);
    });

    it("doesn't count a pending claim as sharing the tab", async () => {
      const { participantClaims } = await import("@/db/schema");
      const claimer = await seed("srch_claimer", "Hopeful Claimer");
      const host = await seed("srch_host", "Wilhelmina Host");
      const { guest } = await tab([host], 4);
      await dbModule.db
        .insert(participantClaims)
        .values({ participantId: guest.id, requesterUserId: claimer.id });
      expect(await participantsLib.suggestAccounts(claimer.id)).toEqual([]);
      expect(await participantsLib.suggestAccounts(host.id)).toEqual([]);
      expect(await found("wilhelmnia", claimer)).toEqual([]);
      expect(await found("wilhelmina", claimer)).toEqual(["srch_host"]);
    });

    it("lists an exact username first even when more than eight match", async () => {
      for (let i = 0; i < 9; i++) await seed(`a${i}_srchmany`, "Crowd");
      await seed("srchmany", "Crowd");
      const results = await found("srchmany");
      expect(results).toHaveLength(8);
      expect(results.slice(0, 3)).toEqual(["srchmany", "a0_srchmany", "a1_srchmany"]);
    });

    it("suggests by shared tabs, then the newest, then username, without guests", async () => {
      const suggested = await participantsLib.suggestAccounts(viewer.id);
      expect(suggested.map((a) => a.username)).toEqual([
        "srch_pal_b",
        "srch_pal_c",
        "srch_pal_a",
        "srch_pal_d",
      ]);
    });

    it("returns only the four public fields", async () => {
      const results = [
        ...(await participantsLib.suggestAccounts(viewer.id)),
        ...(await participantsLib.searchAccounts(viewer.id, "srch_pal")),
        ...(await participantsLib.searchAccounts(viewer.id, "srch_stranger@srch-mail.dev")),
      ];
      expect(results).toHaveLength(9);
      for (const account of results) {
        expect(Object.keys(account).toSorted()).toEqual([
          "avatar",
          "displayName",
          "id",
          "username",
        ]);
      }
    });

    it("serves suggestions and searches from the route", async () => {
      const usernames = async (q: string) => {
        const response = await get(q);
        expect(response.status).toBe(200);
        const body = (await response.json()) as { accounts: { username: string }[] };
        return body.accounts.map((a) => a.username);
      };
      const suggested = ["srch_pal_b", "srch_pal_c", "srch_pal_a", "srch_pal_d"];
      expect(await usernames("")).toEqual(suggested);
      expect(await usernames("  ")).toEqual(suggested);
      for (const q of ["@", "s", "@s"]) expect(await usernames(q), q).toEqual([]);
      expect(await usernames("jonhquil")).toEqual(["srch_pal_a"]);
    });

    it("refuses signed-out requests", async () => {
      for (const q of ["", "srch_pal"]) {
        const response = await get(q, { ...viewer, id: 0 });
        expect(response.status).toBe(401);
        expect(await response.json()).not.toHaveProperty("accounts");
      }
    });
  });

  it("claims a guest only after owner approval, keeping balances stable", async () => {
    const { users } = await import("@/db/schema");
    const [friend] = await dbModule.db.select().from(users).where(eq(users.username, "friendtest"));

    const { event, participants } = await queries.createEventRecord(
      "Claim Event",
      [
        { mode: "guest", name: "Dana" },
        { mode: "guest", name: "Milo" },
      ],
      currentUser.id,
    );
    const dana = participants.find((p) => p.name === "Dana")!;

    // Give Dana a balance before the claim.
    await actions.saveExpenseAction(event.shareToken, {
      payerId: dana.id,
      description: "Pre-claim dinner",
      taxCents: 0,
      tipCents: 0,
      totalCents: 3000,
      splitMode: "even",
      items: [],
      shares: participants.map((p) => ({
        participantId: p.id,
        weightType: "equal" as const,
        weightValue: 10000,
      })),
    });

    // Friend requests the claim.
    currentUser = {
      id: friend.id,
      email: friend.email,
      username: friend.username,
      displayName: friend.displayName,
    };
    const claimForm = new FormData();
    claimForm.set("token", event.shareToken);
    claimForm.set("participantId", String(dana.id));
    await actions.requestClaimAction(claimForm);

    // Friend cannot approve their own claim — they are not the owner.
    redirectMock.mockClear();
    const approveForm = new FormData();
    approveForm.set("token", event.shareToken);
    const pending = await queries.getPendingClaims(event.id);
    expect(pending).toHaveLength(1);
    approveForm.set("claimId", String(pending[0].id));
    approveForm.set("decision", "approve");
    await expect(actions.decideClaimAction(approveForm)).rejects.toThrow(/claimError=/);

    // Owner approves; the guest becomes the friend's account.
    currentUser = {
      id: ownerUserId,
      email: "owner@test.dev",
      username: "ownertest",
      displayName: "Owner",
    };
    await actions.decideClaimAction(approveForm);

    const after = await queries.getEventByToken(event.shareToken);
    const danaAfter = after!.participants.find((p) => p.id === dana.id)!;
    expect(danaAfter.userId).toBe(friend.id);
    expect(danaAfter.userDisplayName).toBe("Friend");

    // Balance carried over unchanged through the linkage.
    const expenseRows = await queries.getExpenses(event.id);
    const ledger = await import("@/lib/ledger");
    const nets = ledger.computeNetBalances(after!.participants, toLedgerExpenses(expenseRows));
    expect(nets.get(dana.id)).toBe(1500);
    expect([...nets.values()].reduce((a, b) => a + b, 0)).toBe(0);
  });

  describe("one claim per person on a tab", () => {
    type User = typeof currentUser;
    let owner: User;
    let friend: User;
    let rival: User;

    beforeAll(async () => {
      const { users } = await import("@/db/schema");
      const load = async (username: string): Promise<User> => {
        const [row] = await dbModule.db.select().from(users).where(eq(users.username, username));
        return {
          id: row.id,
          email: row.email,
          username: row.username,
          displayName: row.displayName,
        };
      };
      owner = await load("ownertest");
      friend = await load("friendtest");
      rival = await load("rivaltest");
    });

    afterEach(() => {
      currentUser = owner;
    });

    async function tabWithGuests() {
      const { event, participants } = await queries.createEventRecord(
        "One Claim Event",
        [
          { mode: "guest", name: "Dana" },
          { mode: "guest", name: "Milo" },
        ],
        owner.id,
      );
      const idOf = (name: string) => participants.find((p) => p.name === name)!.id;
      return { event, dana: idOf("Dana"), milo: idOf("Milo") };
    }

    function claim(token: string, participantId: number, as = friend) {
      currentUser = as;
      const form = new FormData();
      form.set("token", token);
      form.set("participantId", String(participantId));
      return actions.requestClaimAction(form);
    }

    function decide(token: string, claimId: number, decision: "approve" | "deny") {
      currentUser = owner;
      const form = new FormData();
      form.set("token", token);
      form.set("claimId", String(claimId));
      form.set("decision", decision);
      return actions.decideClaimAction(form);
    }

    it("frees a requester whose guest went to someone else", async () => {
      const { event, dana, milo } = await tabWithGuests();
      await claim(event.shareToken, dana, rival);
      await claim(event.shareToken, dana);
      const [rivalClaim] = await queries.getPendingClaims(event.id);
      await decide(event.shareToken, rivalClaim.id, "approve");

      expect(await queries.getClaimStatusesForUser(event.id, friend.id)).toEqual(new Map());
      await claim(event.shareToken, milo);
      expect(await queries.getClaimStatusesForUser(event.id, friend.id)).toEqual(
        new Map([[milo, "pending"]]),
      );
    });

    it("refuses a second guest while a claim is pending, and ignores a repeat", async () => {
      const { event, dana, milo } = await tabWithGuests();
      await claim(event.shareToken, dana);
      await claim(event.shareToken, dana);
      await expect(claim(event.shareToken, milo)).rejects.toThrow(/claimError=claim_pending/);

      const pending = await queries.getPendingClaims(event.id);
      expect(pending.map((c) => c.participantId)).toEqual([dana]);
    });

    it("keeps one claim when two are requested at once", async () => {
      const { event, dana, milo } = await tabWithGuests();
      const results = await Promise.allSettled([
        claim(event.shareToken, dana),
        claim(event.shareToken, milo),
      ]);
      expect(results.map((r) => r.status).toSorted()).toEqual(["fulfilled", "rejected"]);
      expect(await queries.getPendingClaims(event.id)).toHaveLength(1);
    });

    it("lets a denied requester claim someone else, and a claim on another tab", async () => {
      const { event, dana, milo } = await tabWithGuests();
      await claim(event.shareToken, dana);
      const other = await tabWithGuests();
      await claim(other.event.shareToken, other.dana);
      expect(await queries.getPendingClaims(other.event.id)).toHaveLength(1);

      const [pending] = await queries.getPendingClaims(event.id);
      await decide(event.shareToken, pending.id, "deny");

      await claim(event.shareToken, milo);
      expect(await queries.getClaimStatusesForUser(event.id, friend.id)).toEqual(
        new Map([
          [dana, "denied"],
          [milo, "pending"],
        ]),
      );
    });
  });

  it("creates a guest-with-email via createEventRecord without sending an invitation", async () => {
    sendEmailMock.mockClear();
    const { participants } = await queries.createEventRecord(
      "Guest Email Event",
      [
        { mode: "guest", name: "Eve", email: "eve@test.dev" },
        { mode: "guest", name: "Frank" },
      ],
      currentUser.id,
    );
    expect(participants).toHaveLength(2);
    const eve = participants.find((p) => p.name === "Eve")!;
    expect(eve.email).toBe("eve@test.dev");
    expect(eve.invitedAt).toBeNull();
    expect(eve.userId).toBeNull();
    const frank = participants.find((p) => p.name === "Frank")!;
    expect(frank.email).toBeNull();
    expect(frank.invitedAt).toBeNull();
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("adds several picked people at once, or none if one is refused", async () => {
    const { event } = await queries.createEventRecord("Batch Event", [], currentUser.id);
    const names = async () =>
      (await queries.getEventByToken(event.shareToken))!.participants.map((p) => p.name).sort();

    await actions.addParticipantsAction(
      addForm(event.shareToken, [
        { mode: "guest", name: "Ines" },
        { mode: "guest", name: "Jun" },
      ]),
    );
    expect(await names()).toEqual(["Ines", "Jun"]);

    const me = { mode: "account", userId: currentUser.id };
    await expect(
      actions.addParticipantsAction(
        addForm(event.shareToken, [{ mode: "guest", name: "Kit" }, me, me]),
      ),
    ).rejects.toThrow(/addError=/);
    expect(await names()).toEqual(["Ines", "Jun"]);
  });

  it("adds a guest-with-email via addParticipantsAction without sending an invitation", async () => {
    sendEmailMock.mockClear();
    const { event } = await queries.createEventRecord("Add Guest Email Event", [], currentUser.id);
    await actions.addParticipantsAction(
      addForm(event.shareToken, { mode: "guest", name: "Grace", email: "grace@test.dev" }),
    );
    const detail = await queries.getEventByToken(event.shareToken);
    const grace = detail!.participants.find((p) => p.name === "Grace")!;
    expect(grace.email).toBe("grace@test.dev");
    expect(grace.invitedAt).toBeNull();
    expect(grace.userId).toBeNull();
    expect(sendEmailMock).not.toHaveBeenCalled();
  });
});
