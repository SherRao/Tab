import { isValidElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const queries = vi.hoisted(() => ({
  getEventByToken: vi.fn(),
  getTabSnapshot: vi.fn(),
  getPaymentHandles: vi.fn(),
  getPaymentHandlesFor: vi.fn(),
  getPendingClaims: vi.fn(),
  getClaimStatusesForUser: vi.fn(),
  eventHasMoney: vi.fn(),
  getTabStanding: vi.fn(),
  getEventPreviewByToken: vi.fn(),
}));
const auth = vi.hoisted(() => ({ getSessionUser: vi.fn(), requireSession: vi.fn() }));

vi.mock("@/lib/queries", () => queries);
vi.mock("@/lib/auth", () => auth);
vi.mock("@/lib/actions", () => ({ addParticipantsAction: vi.fn() }));
vi.mock("@/lib/auth-actions", () => ({}));

import EventPage from "../(app)/e/[token]/page";
import SettingsPage from "../(app)/e/[token]/settings/page";
import { event as copy } from "@/content/en/event";

type Props = Record<string, unknown>;

/** Every element in a page's returned tree, without rendering any component. */
function elements(node: ReactNode): { name: string; props: Props }[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Props>(node)) return [];
  const name = typeof node.type === "function" ? node.type.name : String(node.type);
  return [
    { name, props: node.props },
    ...Object.values(node.props).flatMap((value) => elements(value as ReactNode)),
  ];
}

const propsOf = (tree: ReactNode, name: string) =>
  elements(tree).find((e) => e.name === name)!.props;

const person = (id: number, name: string, userDisplayName: string | null) => ({
  id,
  name,
  userDisplayName,
  userId: userDisplayName ? id * 10 : null,
  userAvatar: null,
  invitedUserId: null,
  email: null,
  invitedAt: null,
});

const itemShare = (participantId: number) => ({
  participantId,
  groupId: null,
  lineItemId: 7,
  weightType: "equal",
  weightValue: 1,
});

beforeEach(() => {
  auth.getSessionUser.mockResolvedValue(null);
  auth.requireSession.mockResolvedValue({ id: 10, displayName: "Ana A" });
  const detail = {
    event: { id: 1, ownerId: 10, name: "Trip", currency: "CAD", simplifyDebts: true },
    participants: [person(1, "ana", "Ana A"), person(2, "Bo", null)],
  };
  queries.getEventByToken.mockResolvedValue(detail);
  queries.getPaymentHandles.mockResolvedValue([]);
  queries.getPaymentHandlesFor.mockResolvedValue(new Map());
  queries.eventHasMoney.mockResolvedValue(false);
  queries.getTabStanding.mockResolvedValue({ hasReceipts: true, hasUnpaid: true });
  const expenses = [
    {
      expense: {
        id: 5,
        description: "Dinner",
        payerId: 1,
        taxCents: 0,
        tipCents: 0,
        totalCents: 1001,
        splitMode: "itemized",
        occurredOn: "2026-07-04",
        occurredTime: "19:42:00",
      },
      items: [
        { item: { id: 7, name: "Soup", amountCents: 1001 }, participantIds: [1, 2], groupIds: [] },
      ],
      shares: [itemShare(1), itemShare(2)],
    },
  ];
  queries.getTabSnapshot.mockResolvedValue({
    ...detail,
    expenses,
    groups: [],
    payments: [],
    claims: [],
    paymentHandles: [],
  });
});

describe("event page", () => {
  it("shows why accepting an invitation was refused", async () => {
    const tree = await EventPage({
      params: Promise.resolve({ token: "t" }),
      searchParams: Promise.resolve({ inviteError: "already_participate" }),
    });
    expect(propsOf(tree, "ErrorNote").children).toBe(copy.errors.alreadyParticipate);
  });

  it("passes display names, receipts, and cent breakdowns to its sections", async () => {
    const tree = await EventPage({
      params: Promise.resolve({ token: "t" }),
      searchParams: Promise.resolve({}),
    });

    const receiptList = propsOf(tree, "ReceiptList");
    expect(receiptList.nameOf).toEqual(
      new Map([
        [1, "Ana A"],
        [2, "Bo"],
      ]),
    );
    expect(receiptList.receipts).toMatchObject([
      {
        expense: { occurredOn: "2026-07-04", occurredTime: "19:42:00" },
        items: [{ participantNames: ["Ana A", "Bo"] }],
        unlistedParticipantIds: [],
        leftoverIsSplit: false,
      },
    ]);
    expect(propsOf(tree, "PaymentsPanel").participants).toEqual([
      { id: 1, displayName: "Ana A" },
      { id: 2, displayName: "Bo" },
    ]);
    expect(propsOf(tree, "GroupManager").participants).toEqual([
      { id: 1, name: "Ana A" },
      { id: 2, name: "Bo" },
    ]);

    const { people, breakdowns } = propsOf(tree, "BalanceList");
    expect(people).toMatchObject([
      { id: 1, name: "ana", displayName: "Ana A" },
      { id: 2, name: "Bo", displayName: "Bo" },
    ]);
    // 1001 cents split two ways: the first sharer takes the remainder cent.
    expect((breakdowns as Map<number, unknown>).get(2)).toEqual({
      items: [expect.objectContaining({ expenseId: 5, itemName: "Soup", shareCents: 500 })],
      taxShareCents: 0,
      tipShareCents: 0,
      otherExtrasShareCents: 0,
      totalConsumedCents: 500,
      totalPaidCents: 0,
      netCents: -500,
    });
  });
});

describe("who is offered changes", () => {
  const open = () =>
    EventPage({ params: Promise.resolve({ token: "t" }), searchParams: Promise.resolve({}) });

  it("offers them to people on the tab only", async () => {
    queries.getPendingClaims.mockResolvedValue([]);
    queries.getClaimStatusesForUser.mockResolvedValue(new Map());
    const offered = async () => {
      const tree = await open();
      return ["EventHeader", "ReceiptList", "BalanceList", "GroupManager"].map(
        (name) => propsOf(tree, name).canEdit,
      );
    };

    expect(await offered()).toEqual([false, false, false, false]);

    auth.getSessionUser.mockResolvedValue({ id: 99, displayName: "Stranger" });
    expect(await offered()).toEqual([false, false, false, false]);

    auth.getSessionUser.mockResolvedValue({ id: 10, displayName: "Ana A" });
    expect(await offered()).toEqual([true, true, true, true]);
  });

  it("offers nobody any on a settled tab, nor suggested payments", async () => {
    const snapshot = await queries.getTabSnapshot("t");
    queries.getTabSnapshot.mockResolvedValue({
      ...snapshot,
      event: { ...snapshot.event, settled: true },
      payments: [
        {
          id: 1,
          fromParticipantId: 2,
          toParticipantId: 1,
          amountCents: 100,
          recordedByUserId: 10,
        },
      ],
    });
    queries.getPendingClaims.mockResolvedValue([]);
    queries.getClaimStatusesForUser.mockResolvedValue(new Map());
    // The owner, who could otherwise edit the guest's payment.
    auth.getSessionUser.mockResolvedValue({ id: 10, displayName: "Ana A" });

    const tree = await open();
    for (const name of ["ReceiptList", "BalanceList", "GroupManager"]) {
      expect(propsOf(tree, name).canEdit, name).toBe(false);
    }
    for (const name of ["EventHeader", "YourMove", "BalanceList", "PaymentsPanel"]) {
      expect(propsOf(tree, name).settled, name).toBe(true);
    }
    expect(propsOf(tree, "PaymentsPanel").history).toMatchObject([{ id: 1, editable: false }]);
    expect(propsOf(tree, "YourMove").needsPaymentHandle).toBe(false);
    expect(propsOf(tree, "EventTabs").settleCount).toBe(0);
  });

  it("offers an invitee their invitation, and no changes or claims", async () => {
    queries.getClaimStatusesForUser.mockResolvedValue(new Map());
    const snapshot = await queries.getTabSnapshot("t");
    const viewer = { id: 99, email: "cy@test.dev", displayName: "Cy" };
    auth.getSessionUser.mockResolvedValue(viewer);
    const invitedAt = new Date();
    for (const invitation of [{ invitedUserId: 99 }, { email: viewer.email }]) {
      const invited = {
        ...snapshot,
        participants: [
          ...snapshot.participants,
          { ...person(3, "Cy", null), invitedAt, ...invitation },
        ],
      };
      queries.getTabSnapshot.mockResolvedValue(invited);
      const tree = await open();
      expect(propsOf(tree, "InviteCard")).toMatchObject({ participantId: 3, name: "Cy" });
      expect(propsOf(tree, "EventHeader")).toMatchObject({ canEdit: false, invited: true });
      expect(propsOf(tree, "BalanceList").viewerInvited).toBe(true);
      expect(propsOf(tree, "YourMove").invited).toBe(true);

      queries.getTabSnapshot.mockResolvedValue({
        ...invited,
        event: { ...snapshot.event, settled: true },
      });
      expect(propsOf(await open(), "InviteCard").settled).toBe(true);
    }

    auth.getSessionUser.mockResolvedValue({ ...viewer, id: 98, email: "eve@test.dev" });
    expect(elements(await open()).some((e) => e.name === "InviteCard")).toBe(false);
  });

  it("tells someone with a pending claim that they're waiting", async () => {
    auth.getSessionUser.mockResolvedValue({ id: 99, displayName: "Stranger" });
    queries.getClaimStatusesForUser.mockResolvedValue(new Map([[2, "pending"]]));
    expect(propsOf(await open(), "EventHeader").claimPending).toBe(true);
  });
});

describe("whose payment handles the page loads", () => {
  // Bo owes Ana 500 cents.
  const handles = [{ service: "interac", label: null, handle: "ana@example.com" }];
  const people = [person(1, "ana", "Ana A"), person(2, "Bo", "Bo B")];
  const open = async (
    viewerId: number | null,
    state: object = {},
    participants: object[] = people,
  ) => {
    queries.getTabSnapshot.mockResolvedValue({
      ...(await queries.getTabSnapshot("t")),
      event: { id: 1, ownerId: 99, name: "Trip", currency: "CAD", simplifyDebts: true, ...state },
      participants,
    });
    queries.getPendingClaims.mockResolvedValue([]);
    queries.getClaimStatusesForUser.mockResolvedValue(new Map());
    auth.getSessionUser.mockResolvedValue(viewerId && { id: viewerId, displayName: "V" });
    queries.getPaymentHandlesFor.mockClear();
    queries.getPaymentHandlesFor.mockImplementation(
      async (ids: number[]) => new Map(ids.map((id) => [id, handles])),
    );
    const tree = await EventPage({
      params: Promise.resolve({ token: "t" }),
      searchParams: Promise.resolve({}),
    });
    const [asked] = queries.getPaymentHandlesFor.mock.calls[0];
    const summary = propsOf(tree, "YourMove").handlesOf;
    expect(propsOf(tree, "PaymentsPanel").handlesOf).toEqual(summary);
    return { asked, summary };
  };

  it("gives the payer the recipient's", async () => {
    expect(await open(20)).toEqual({ asked: [10], summary: new Map([[1, handles]]) });
  });

  it("gives the payer nothing while the recipient hasn't accepted", async () => {
    const invited = { ...person(1, "ana", null), invitedUserId: 10 };
    expect(await open(20, {}, [invited, people[1]])).toEqual({ asked: [], summary: new Map() });
  });

  it.each([
    ["the recipient", 10, {}],
    ["an owner who owes nothing", 99, {}],
    ["an anonymous viewer", null, {}],
    ["the payer on a draft", 20, { draft: true }],
    ["the payer on a settled tab", 20, { settled: true }],
  ])("gives %s nobody's", async (_, viewerId, state) => {
    expect(await open(viewerId, state)).toEqual({ asked: [], summary: new Map() });
  });
});

describe("the prompt for a missing payment handle", () => {
  // Bo owes Ana 500 cents.
  const prompted = async (viewerId: number | null, draft = false) => {
    const snapshot = await queries.getTabSnapshot("t");
    queries.getTabSnapshot.mockResolvedValue({
      ...snapshot,
      event: { ...snapshot.event, draft },
      participants: [person(1, "ana", "Ana A"), person(2, "Bo", "Bo B")],
    });
    queries.getPendingClaims.mockResolvedValue([]);
    queries.getClaimStatusesForUser.mockResolvedValue(new Map());
    auth.getSessionUser.mockResolvedValue(viewerId && { id: viewerId, displayName: "V" });
    const tree = await EventPage({
      params: Promise.resolve({ token: "t" }),
      searchParams: Promise.resolve({}),
    });
    return propsOf(tree, "YourMove").needsPaymentHandle;
  };

  it("shows to the person owed, until they save a handle", async () => {
    expect(await prompted(10)).toBe(true);
    expect(queries.getPaymentHandles).toHaveBeenLastCalledWith(10);
    queries.getPaymentHandles.mockResolvedValue([
      { service: "interac", label: null, handle: "ana@example.com" },
    ]);
    expect(await prompted(10)).toBe(false);
  });

  it.each([
    ["the payer", 20, false],
    ["someone who isn't on the tab", 99, false],
    ["an anonymous viewer", null, false],
    ["the person owed on a draft", 10, true],
  ])("doesn't show to %s", async (_, viewerId, draft) => {
    expect(await prompted(viewerId, draft)).toBe(false);
  });
});

describe("settings page errors", () => {
  const errorShown = async (error?: string) => {
    const tree = await SettingsPage({
      params: Promise.resolve({ token: "t" }),
      searchParams: Promise.resolve({ error }),
    });
    return elements(tree).find((e) => e.name === "ErrorNote")?.props.children;
  };

  it("shows copy for known codes only", async () => {
    const [code, message] = Object.entries(copy.settings.errors)[0];
    expect(await errorShown(code)).toBe(message);
    expect(await errorShown("toString")).toBeUndefined();
    expect(await errorShown("nope")).toBeUndefined();
    expect(await errorShown()).toBeUndefined();
  });
});
