import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import postgres from "postgres";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const redirectMock = vi.fn();
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirectMock(url) }));

const session = { userId: 0 };
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = () => ({
    id: session.userId,
    email: "atomic-owner@test.dev",
    username: "atomicowner",
    displayName: "Owner",
  });
  return { ...actual, requireSession: async () => user(), getSessionUser: async () => user() };
});

// Names that make the database fail partway through a write. The triggers only
// fire for these names, so other test files sharing the database are unaffected.
const FAIL_CREATE = "atomic-fail-create";
const FAIL_UPDATE = "atomic-fail-update";
const FAIL_CLAIM = "atomic-fail-claim";

let admin: ReturnType<typeof postgres>;
let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");
let ownerId = 0;
let requesterId = 0;

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  const [owner] = await dbModule.db
    .insert(schema.users)
    .values({ email: "atomic-owner@test.dev", username: "atomicowner", displayName: "Owner" })
    .returning();
  const [requester] = await dbModule.db
    .insert(schema.users)
    .values({ email: "atomic-req@test.dev", username: "atomicreq", displayName: "Requester" })
    .returning();
  ownerId = owner.id;
  requesterId = requester.id;
  session.userId = ownerId;

  admin = postgres(process.env.POSTGRES_URL!, { max: 1, onnotice: () => {} });
  await admin.unsafe(`
    CREATE OR REPLACE FUNCTION atomic_test_fail_member() RETURNS trigger AS $$
    BEGIN
      IF EXISTS (SELECT 1 FROM groups WHERE id = NEW.group_id AND name IN ('${FAIL_CREATE}', '${FAIL_UPDATE}')) THEN
        RAISE EXCEPTION 'forced failure adding group members';
      END IF;
      RETURN NEW;
    END $$ LANGUAGE plpgsql;
    CREATE OR REPLACE FUNCTION atomic_test_fail_claim() RETURNS trigger AS $$
    BEGIN
      IF NEW.status = 'approved' AND EXISTS (
        SELECT 1 FROM participants WHERE id = NEW.participant_id AND name = '${FAIL_CLAIM}'
      ) THEN
        RAISE EXCEPTION 'forced failure approving claim';
      END IF;
      RETURN NEW;
    END $$ LANGUAGE plpgsql;
    DROP TRIGGER IF EXISTS atomic_test_fail_member ON "participantGroup";
    CREATE TRIGGER atomic_test_fail_member BEFORE INSERT ON "participantGroup"
      FOR EACH ROW EXECUTE FUNCTION atomic_test_fail_member();
    DROP TRIGGER IF EXISTS atomic_test_fail_claim ON participant_claims;
    CREATE TRIGGER atomic_test_fail_claim BEFORE UPDATE ON participant_claims
      FOR EACH ROW EXECUTE FUNCTION atomic_test_fail_claim();
  `);
});

afterAll(async () => {
  if (!hasDb) return;
  await admin.unsafe(`
    DROP TRIGGER IF EXISTS atomic_test_fail_member ON "participantGroup";
    DROP TRIGGER IF EXISTS atomic_test_fail_claim ON participant_claims;
    DROP FUNCTION IF EXISTS atomic_test_fail_member();
    DROP FUNCTION IF EXISTS atomic_test_fail_claim();
  `);
  await admin.end();
});

describe.skipIf(!hasDb)("group writes are atomic", () => {
  it("createGroup leaves no group behind when adding members fails", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Atomic create",
      ["Ann", "Ben"],
      ownerId,
    );
    await expect(
      actions.createGroupAction(
        event.shareToken,
        FAIL_CREATE,
        participants.map((p) => p.id),
      ),
    ).rejects.toThrow();
    expect(await queries.getGroupsForEvent(event.id)).toEqual([]);
  });

  it("updateGroup keeps the old name and members when the rewrite fails", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Atomic update",
      ["Ann", "Ben", "Cy"],
      ownerId,
    );
    const [ann, ben, cy] = participants.map((p) => p.id);
    const created = await actions.createGroupAction(event.shareToken, "Pair", [ann, ben]);
    if (!created.ok) throw new Error(created.code);

    await expect(
      actions.updateGroupAction(event.shareToken, created.id, FAIL_UPDATE, [cy]),
    ).rejects.toThrow();

    const [group] = await queries.getGroupsForEvent(event.id);
    expect(group.name).toBe("Pair");
    const members = await dbModule.db
      .select()
      .from(schema.participantGroup)
      .where(eq(schema.participantGroup.groupId, created.id));
    expect(members.map((m) => m.participantId).sort()).toEqual([ann, ben].sort());
  });
});

describe.skipIf(!hasDb)("approving a claim is atomic", () => {
  async function pendingClaim(guestName: string) {
    const { event, participants } = await queries.createEventRecord(
      "Atomic claim",
      [guestName],
      ownerId,
    );
    const guest = participants.find((p) => p.name === guestName)!;
    const [claim] = await dbModule.db
      .insert(schema.participantClaims)
      .values({ participantId: guest.id, requesterUserId: requesterId })
      .returning();
    const form = new FormData();
    form.set("token", event.shareToken);
    form.set("claimId", String(claim.id));
    form.set("decision", "approve");
    return { guest, claim, form };
  }

  async function rows(participantId: number, claimId: number) {
    const [participant] = await dbModule.db
      .select()
      .from(schema.participants)
      .where(eq(schema.participants.id, participantId));
    const [claim] = await dbModule.db
      .select()
      .from(schema.participantClaims)
      .where(eq(schema.participantClaims.id, claimId));
    return { participant, claim };
  }

  it("leaves the account unlinked and the claim pending when marking it approved fails", async () => {
    const { guest, claim, form } = await pendingClaim(FAIL_CLAIM);
    await expect(actions.decideClaimAction(form)).rejects.toThrow();
    const after = await rows(guest.id, claim.id);
    expect(after.participant.userId).toBeNull();
    expect(after.claim.status).toBe("pending");
  });

  it("links the account and approves the claim together when nothing fails", async () => {
    const { guest, claim, form } = await pendingClaim("Dee");
    await actions.decideClaimAction(form);
    const after = await rows(guest.id, claim.id);
    expect(after.participant.userId).toBe(requesterId);
    expect(after.claim.status).toBe("approved");
  });

  it("still reports a link conflict as an error code and leaves the claim pending", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Atomic conflict",
      ["Eve"],
      ownerId,
    );
    // The requester is already on this tab as another participant.
    await dbModule.db.insert(schema.participants).values({
      eventId: event.id,
      name: "Requester here",
      userId: requesterId,
    });
    const [claim] = await dbModule.db
      .insert(schema.participantClaims)
      .values({ participantId: participants[0].id, requesterUserId: requesterId })
      .returning();
    const form = new FormData();
    form.set("token", event.shareToken);
    form.set("claimId", String(claim.id));
    form.set("decision", "approve");
    redirectMock.mockClear();
    await actions.decideClaimAction(form);
    expect(redirectMock).toHaveBeenCalledWith(expect.stringContaining("already_participate"));
    const [row] = await dbModule.db
      .select()
      .from(schema.participantClaims)
      .where(and(eq(schema.participantClaims.id, claim.id)));
    expect(row.status).toBe("pending");
  });
});
