import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";
import { account as accountCopy } from "@/content/en/account";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

let sessionUser: { id: number; email: string; username: string; displayName: string } | null = null;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    requireSession: async () => {
      if (!sessionUser) throw new Error("NEXT_REDIRECT:/signin");
      return { ...sessionUser };
    },
    destroySession: async () => {},
  };
});

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let account: typeof import("@/lib/account");
let accountActions: typeof import("@/lib/account-actions");
let queries: typeof import("@/lib/queries");
let ledger: typeof import("@/lib/ledger");
let ledgerInput: typeof import("@/lib/ledger-input");
let paymentsAccess: typeof import("@/lib/payments-access");
let eq: typeof import("drizzle-orm").eq;

// Usernames must fit the 24-character rule, so keep the per-run suffix short.
const run = Math.random().toString(36).slice(2, 7);
let seq = 0;

async function seedUser(label: string) {
  const n = ++seq;
  const [user] = await dbModule.db
    .insert(schema.users)
    .values({
      email: `del-${label}-${n}-${run}@test.dev`,
      username: `dl${n}${run}`,
      displayName: `Del ${label}`,
    })
    .returning();
  return user;
}

async function seedTab(ownerId: number, name: string) {
  const [event] = await dbModule.db
    .insert(schema.events)
    .values({ name, shareToken: `del-${run}-${++seq}`, ownerId })
    .returning();
  return event;
}

async function userExists(id: number) {
  const rows = await dbModule.db.select().from(schema.users).where(eq(schema.users.id, id));
  return rows.length === 1;
}

function signInAs({ id, email, username, displayName }: NonNullable<typeof sessionUser>) {
  sessionUser = { id, email, username, displayName };
}

/** Net balances in cents on a tab, computed the way the event page does. */
async function netBalances(token: string, eventId: number): Promise<Record<number, number>> {
  const detail = await queries.getEventByToken(token);
  if (!detail) throw new Error("no tab");
  const expenses = ledgerInput.toLedgerExpenses(await queries.getExpenses(eventId));
  return Object.fromEntries(ledger.computeNetBalances(detail.participants, expenses));
}

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  account = await import("@/lib/account");
  accountActions = await import("@/lib/account-actions");
  queries = await import("@/lib/queries");
  ledger = await import("@/lib/ledger");
  ledgerInput = await import("@/lib/ledger-input");
  paymentsAccess = await import("@/lib/payments-access");
  ({ eq } = await import("drizzle-orm"));
});

describe.skipIf(!hasDb)("deleteAccount", () => {
  it("refuses while the account owns a tab, and deletes nothing", async () => {
    const owner = await seedUser("owner");
    await seedTab(owner.id, "Ski");

    const result = await account.deleteAccount(owner.id, owner.username);

    expect(result).toEqual({ ok: false, error: "owns_tabs" });
    expect(await userExists(owner.id)).toBe(true);
  });

  it("has copy for every refusal the page can show", () => {
    expect(accountCopy.errors).toHaveProperty("username_mismatch");
    expect(accountCopy.errors).toHaveProperty("owns_tabs");
  });

  it("refuses a username that is not the account's, and deletes nothing", async () => {
    const user = await seedUser("typo");

    const result = await account.deleteAccount(user.id, "someone_else");

    expect(result).toEqual({ ok: false, error: "username_mismatch" });
    expect(await userExists(user.id)).toBe(true);
  });

  it("keeps balances to the exact cent and turns the linked participant into a guest", async () => {
    const sam = await seedUser("sam");
    const ana = await seedUser("ana");
    const event = await seedTab(ana.id, "Dinner");
    const [samP, anaP] = await dbModule.db
      .insert(schema.participants)
      .values([
        { eventId: event.id, name: "Sam", userId: sam.id, email: sam.email },
        { eventId: event.id, name: "Ana", userId: ana.id },
      ])
      .returning();
    // 1000 cents paid by Sam, split equally: Sam is owed 500, Ana owes 500.
    const [expense] = await dbModule.db
      .insert(schema.expenses)
      .values({ eventId: event.id, payerId: samP.id, totalCents: 1000, splitMode: "even" })
      .returning();
    await dbModule.db.insert(schema.expenseShares).values([
      { expenseId: expense.id, participantId: samP.id, weightType: "equal", weightValue: 1 },
      { expenseId: expense.id, participantId: anaP.id, weightType: "equal", weightValue: 1 },
    ]);
    const before = await netBalances(event.shareToken, event.id);
    expect(before[samP.id]).toBe(500);
    expect(before[anaP.id]).toBe(-500);

    const result = await account.deleteAccount(sam.id, sam.username.toUpperCase());
    expect(result).toEqual({ ok: true });

    const after = await netBalances(event.shareToken, event.id);
    expect(after).toEqual(before);
    const [samAfter] = await dbModule.db
      .select()
      .from(schema.participants)
      .where(eq(schema.participants.id, samP.id));
    expect(samAfter.userId).toBeNull();
    expect(samAfter.email).toBeNull();
    expect(samAfter.name).toBe(sam.displayName);
    expect(await userExists(sam.id)).toBe(false);
  });

  it("clears invitations to the account and to its email", async () => {
    const gone = await seedUser("invitee");
    const other = await seedUser("host");
    const event = await seedTab(other.id, "Invites");
    const [byId, byEmail] = await dbModule.db
      .insert(schema.participants)
      .values([
        { eventId: event.id, name: "By id", invitedUserId: gone.id, invitedAt: new Date() },
        {
          eventId: event.id,
          name: "By email",
          email: gone.email,
          invitedAt: new Date(),
        },
      ])
      .returning();

    await account.deleteAccount(gone.id, gone.username);

    const rows = await dbModule.db
      .select()
      .from(schema.participants)
      .where(eq(schema.participants.eventId, event.id));
    for (const id of [byId.id, byEmail.id]) {
      const row = rows.find((r) => r.id === id)!;
      expect(row.invitedAt).toBeNull();
      expect(row.invitedUserId).toBeNull();
      expect(row.email).toBeNull();
      expect(row.userId).toBeNull();
    }

    // A new account with the same email is not invited to the tab.
    const [again] = await dbModule.db
      .insert(schema.users)
      .values({ email: gone.email, username: `re${run}${seq}`, displayName: "Again" })
      .returning();
    expect(await queries.getPendingInvitations({ id: again.id, email: again.email })).toEqual([]);
  });

  it("leaves a payment's amount unchanged, nulls its recorder, and lets only the payer edit it", async () => {
    const payer = await seedUser("payer");
    const recipient = await seedUser("recipient");
    const viewer = await seedUser("viewer");
    const event = await seedTab(payer.id, "Payments");
    const [payerP, recipientP] = await dbModule.db
      .insert(schema.participants)
      .values([
        { eventId: event.id, name: "Payer", userId: payer.id },
        { eventId: event.id, name: "Recipient", userId: recipient.id },
      ])
      .returning();
    // The recipient recorded a 700-cent payment from the payer to themselves.
    const [payment] = await dbModule.db
      .insert(schema.payments)
      .values({
        eventId: event.id,
        fromParticipantId: payerP.id,
        toParticipantId: recipientP.id,
        amountCents: 700,
        recordedByUserId: recipient.id,
      })
      .returning();

    // Recipient's account is deleted; the payer's account is not.
    await account.deleteAccount(recipient.id, recipient.username);

    const [after] = await dbModule.db
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.id, payment.id));
    expect(after.amountCents).toBe(700);
    expect(after.recordedByUserId).toBeNull();

    const participants = await dbModule.db
      .select({ id: schema.participants.id, userId: schema.participants.userId })
      .from(schema.participants)
      .where(eq(schema.participants.eventId, event.id));
    const ctx = (viewerUserId: number) => ({
      viewerUserId,
      ownerUserId: payer.id,
      participants,
    });
    const row = {
      fromParticipantId: payerP.id,
      toParticipantId: recipientP.id,
      recordedByUserId: after.recordedByUserId,
    };
    expect(paymentsAccess.canModifyPayment(ctx(payer.id), row)).toBe(true);
    expect(paymentsAccess.canModifyPayment(ctx(viewer.id), row)).toBe(false);
  });
});

describe.skipIf(!hasDb)("owner foreign key", () => {
  it("refuses to delete a user who still owns a tab, at the database", async () => {
    const owner = await seedUser("fk");
    await seedTab(owner.id, "Locked");

    const err = await dbModule.db
      .delete(schema.users)
      .where(eq(schema.users.id, owner.id))
      .then(
        () => null,
        (e: unknown) => e,
      );

    expect(account.isForeignKeyViolation(err, account.OWNER_CONSTRAINT)).toBe(true);
    expect(await userExists(owner.id)).toBe(true);
  });
});

describe.skipIf(!hasDb)("deleteAccountAction", () => {
  it("sends a mismatched username back to the account page with its code", async () => {
    const user = await seedUser("action");
    signInAs(user);
    const form = new FormData();
    form.set("username", "wrong_name");

    await expect(accountActions.deleteAccountAction(form)).rejects.toThrow(
      "NEXT_REDIRECT:/account?error=username_mismatch",
    );
    expect(await userExists(user.id)).toBe(true);
  });

  it("deletes only the signed-in account when the username matches", async () => {
    const user = await seedUser("action-ok");
    const bystander = await seedUser("bystander");
    signInAs(user);
    const form = new FormData();
    form.set("username", user.username);

    await expect(accountActions.deleteAccountAction(form)).rejects.toThrow("NEXT_REDIRECT:/");
    expect(await userExists(user.id)).toBe(false);
    expect(await userExists(bystander.id)).toBe(true);
  });
});
