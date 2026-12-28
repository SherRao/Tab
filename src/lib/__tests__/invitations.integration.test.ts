import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { hasDb } from "./test-db";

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
