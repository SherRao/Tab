import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ClaimStatus } from "@/db/schema";
import { BalanceBreakdown } from "../balance-breakdown";
import { BalanceList } from "../balance-list";
import { ClaimRequests } from "../claim-requests";
import { EventHeader } from "../event-header";
import { GroupManager } from "../group-manager";
import { PaymentsPanel } from "../payments-panel";
import { ReceiptList } from "../receipt-list";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const count = (html: string, part: string) => html.split(part).length - 1;

describe("EventHeader", () => {
  const render = (isOwner: boolean, startsOn: string | null, canEdit = true) =>
    renderToStaticMarkup(
      createElement(EventHeader, {
        token: "tok",
        eventName: "Cabin",
        viewerSignedIn: true,
        canEdit,
        claimPending: false,
        isOwner,
        receiptCount: 0,
        grandTotalCents: 0,
        currency: "CAD",
        startsOn,
        endsOn: null,
      }),
    );

  it("links settings for the owner only and shows dates when set", () => {
    expect(render(true, "2026-07-04")).toContain('href="/e/tok/settings"');
    expect(render(true, "2026-07-04")).toContain("Jul 4, 2026");
    expect(render(false, null)).not.toContain("/e/tok/settings");
    expect(render(false, null)).not.toContain("aria-label");
  });

  it("offers a new receipt only to viewers who can edit", () => {
    expect(render(false, null)).toContain('href="/e/tok/expenses/new"');
    const readOnly = render(false, null, false);
    expect(readOnly).not.toContain("/e/tok/expenses/new");
    expect(readOnly).toContain("Only people on this tab can make changes.");
  });
});

describe("ReceiptList", () => {
  const html = renderToStaticMarkup(
    createElement(ReceiptList, {
      token: "tok",
      receipts: [
        {
          expense: {
            id: 1,
            description: "Dinner",
            payerId: 1,
            taxCents: 0,
            tipCents: 0,
            totalCents: 2000,
            splitMode: "itemized",
            occurredOn: null,
            occurredTime: null,
          },
          items: [
            {
              id: 10,
              name: "Tacos",
              amountCents: 2000,
              participantIds: [1, 2],
              participantNames: ["Ana", "Bo"],
            },
          ],
          unlistedParticipantIds: [],
          shares: [],
          sharedWithIds: [],
        },
      ],
      nameOf: new Map([[1, "Ana"]]),
      colorOf: new Map([
        [1, 3],
        [2, 9],
      ]),
      canEdit: false,
      currency: "CAD",
    }),
  );

  it("names each person on a line in their color, read as a list", () => {
    expect(html).toMatch(
      />Ana<\/span><\/span><span><span class="sr-only">, <\/span><span[^>]*>Bo</,
    );
    expect(count(html, "background:")).toBe(2);
  });

  it("shows the people an as-a-total receipt is split between", () => {
    const split = renderToStaticMarkup(
      createElement(ReceiptList, {
        token: "tok",
        receipts: [
          {
            expense: {
              id: 2,
              description: "Cab",
              payerId: 1,
              taxCents: 0,
              tipCents: 0,
              totalCents: 900,
              splitMode: "even",
              occurredOn: null,
              occurredTime: null,
            },
            items: [],
            shares: [{ participantId: 2, weightType: "equal", weightValue: 1 }],
            unlistedParticipantIds: [],
            sharedWithIds: [1, 2],
          },
        ],
        nameOf: new Map([
          [1, "Ana"],
          [2, "Bo"],
        ]),
        colorOf: new Map([
          [1, 3],
          [2, 9],
        ]),
        canEdit: false,
        currency: "CAD",
      }),
    );
    expect(split).toContain('aria-label="Split between"');
    expect(split).toContain(">Ana</span>");
    expect(split).toContain(">Bo</span>");
  });

  describe("unlisted amount", () => {
    const renderWith = (
      totalCents: number,
      taxCents: number,
      itemCents: number,
      unlistedParticipantIds: number[],
    ) =>
      renderToStaticMarkup(
        createElement(ReceiptList, {
          token: "tok",
          receipts: [
            {
              expense: {
                id: 2,
                description: "Market",
                payerId: 1,
                taxCents,
                tipCents: 0,
                totalCents,
                splitMode: "itemized",
                occurredOn: null,
                occurredTime: null,
              },
              items: [
                {
                  id: 20,
                  name: "Bread",
                  amountCents: itemCents,
                  participantIds: [1],
                  participantNames: ["Ana"],
                },
              ],
              unlistedParticipantIds,
              shares: [],
              sharedWithIds: [],
            },
          ],
          nameOf: new Map([
            [1, "Ana"],
            [2, "Bo"],
          ]),
          colorOf: new Map([
            [1, 3],
            [2, 9],
          ]),
          canEdit: false,
          currency: "CAD",
        }),
      );

    it("names the people who bear a total above the lines, tax, and tip", () => {
      // Lines 2000 + tax 200 = 2200 against a 2400 total: 200 is unlisted, borne by Bo.
      const html = renderWith(2400, 200, 2000, [2]);
      expect(html).toContain("Unlisted CA$2.00");
      expect(html).toMatch(
        /Unlisted CA\$2\.00<\/span><span class="inline-flex[^>]*><span[^>]*>Bo</,
      );
      expect(html).not.toContain("Unlisted discount");
      expect(html).not.toContain("in proportion");
    });

    it("labels a total below the lines as a discount", () => {
      // Lines 2000 against a 1800 total: 200 comes back to Ana.
      const html = renderWith(1800, 0, 2000, [1]);
      expect(html).toContain("Unlisted discount CA$2.00");
      expect(html).toMatch(
        /Unlisted discount CA\$2\.00<\/span><span class="inline-flex[^>]*><span[^>]*>Ana</,
      );
    });

    it("shows nothing extra when the lines, tax, and tip add up to the total", () => {
      const html = renderWith(2200, 200, 2000, []);
      expect(html).not.toContain("Unlisted");
    });
  });
});

describe("BalanceBreakdown", () => {
  const render = (netCents: number) =>
    renderToStaticMarkup(
      createElement(BalanceBreakdown, {
        participantId: 7,
        currency: "CAD",
        breakdown: {
          items: [],
          taxShareCents: 0,
          tipShareCents: 0,
          otherExtrasShareCents: 0,
          totalConsumedCents: 0,
          totalPaidCents: 0,
          netCents,
        },
        left: "name",
        right: "amount",
      }),
    );

  it("is a collapsed button for settled rows too, so their breakdown opens", () => {
    expect(render(5)).toContain('aria-expanded="false" aria-controls="breakdown-7"');
    expect(render(0)).toContain('aria-expanded="false" aria-controls="breakdown-7"');
  });
});

describe("BalanceList claims", () => {
  const guest = (id: number, name: string) => ({
    id,
    name,
    displayName: name,
    userId: null,
    email: null,
    invitedAt: null,
  });
  const render = (
    claims: [number, ClaimStatus][],
    viewerParticipantId: number | null = null,
    { signedIn = true, claimOnLoad }: { signedIn?: boolean; claimOnLoad?: string } = {},
  ) =>
    renderToStaticMarkup(
      createElement(BalanceList, {
        token: "tok",
        people: [guest(1, "Dana"), guest(2, "Milo")],
        nets: new Map(),
        viewerClaims: new Map(claims),
        signedIn,
        canEdit: false,
        viewerParticipantId,
        claimOnLoad,
        addAction: () => {},
        breakdowns: new Map(),
        avatarOf: new Map(),
        currency: "CAD",
      }),
    );

  it("offers every guest until the viewer has a pending claim", () => {
    expect(count(render([]), "as me<")).toBe(2);
    const pending = render([[1, "pending"]]);
    expect(pending).not.toContain("as me<");
    expect(count(pending, "Claim sent, waiting for")).toBe(1);
  });

  it("offers the others again after a denial, and nobody once the viewer is on the tab", () => {
    const denied = render([[1, "denied"]]);
    expect(count(denied, "as me<")).toBe(1);
    expect(denied).toContain("turned down your claim");
    const joined = render([[1, "denied"]], 5);
    expect(joined).not.toContain("as me<");
    expect(joined).not.toContain("turned down your claim");
  });

  it("sends a signed-out viewer to sign in and back to the guest they chose", () => {
    const html = render([], null, { signedIn: false, claimOnLoad: "1" });
    expect(count(html, "as me<")).toBe(2);
    expect(html).toContain('href="/signin?next=%2Fe%2Ftok%3Fclaim%3D1"');
    expect(html).toContain('href="/signin?next=%2Fe%2Ftok%3Fclaim%3D2"');
    expect(html).not.toContain("<form");
  });

  it("opens the chosen guest's confirmation only if the viewer can still claim them", () => {
    const dialog = "Are you sure you&#x27;re Dana?";
    expect(render([], null, { claimOnLoad: "1" })).toContain(dialog);
    expect(render([], null, { claimOnLoad: "9" })).not.toContain("Are you sure");
    expect(render([], 5, { claimOnLoad: "1" })).not.toContain("Are you sure");
    expect(render([[1, "denied"]], null, { claimOnLoad: "1" })).not.toContain("Are you sure");
    expect(render([[2, "pending"]], null, { claimOnLoad: "1" })).not.toContain("Are you sure");
  });
});

describe("ClaimRequests", () => {
  it("renders an approve form and a deny form for each claim", () => {
    const html = renderToStaticMarkup(
      createElement(ClaimRequests, {
        token: "tok",
        claims: [
          {
            id: 3,
            participantId: 7,
            requesterUsername: "sam",
            requesterAvatar: { kind: "initial", letter: "S" },
          },
        ],
        guestNameOf: () => "Alex",
        avatarOf: new Map(),
      }),
    );
    const [approve, deny] = html.match(/<form.*?<\/form>/g) ?? [];
    expect(count(html, "<form")).toBe(2);
    for (const form of [approve, deny]) {
      expect(form).toContain('name="token" value="tok"');
      expect(form).toContain('name="claimId" value="3"');
    }
    expect(approve).toContain('name="decision" value="approve"');
    expect(approve).toContain("btn-ink btn-sm");
    expect(approve).toContain(">Approve<");
    expect(deny).toContain('name="decision" value="deny"');
    expect(deny).toContain("btn-ghost btn-sm hover:text-red-700");
    expect(deny).toContain(">Deny<");
  });
});

describe("GroupManager", () => {
  const render = (canEdit: boolean) =>
    renderToStaticMarkup(
      createElement(GroupManager, {
        token: "tok",
        eventName: "Cabin",
        participants: [{ id: 1, name: "Sam" }],
        groups: [{ id: 2, name: "Drivers", memberIds: [1] }],
        canEdit,
      }),
    );

  it("offers editing only to viewers who can edit", () => {
    expect(count(render(true), "<button")).toBe(2);
    expect(render(false)).not.toContain("<button");
    expect(render(false)).toContain("Drivers");
  });
});

describe("PaymentsPanel", () => {
  it("shows actions only where the viewer is allowed them", () => {
    const row = {
      fromParticipantId: 1,
      toParticipantId: 2,
      amountCents: 500,
      note: null,
      createdAt: new Date("2026-07-04T12:00:00Z"),
      recordedByName: null,
    };
    const html = renderToStaticMarkup(
      createElement(PaymentsPanel, {
        token: "tok",
        transfers: [
          { fromId: 1, toId: 2, amountCents: 1234 },
          { fromId: 2, toId: 1, amountCents: 99 },
        ],
        history: [
          { ...row, id: 1, editable: true },
          { ...row, id: 2, editable: false },
        ],
        participants: [],
        nameOf: new Map([
          [1, "Sam"],
          [2, "Alex"],
        ]),
        avatarOf: new Map(),
        recordableSenderIds: [1],
        recipientsBySender: { 1: [2] },
        defaultSenderId: 1,
        claimHref: "/signin",
        currency: "CAD",
      }),
    );
    expect(count(html, ">Mark as paid<")).toBe(1);
    expect(count(html, ">Edit<")).toBe(1);
    expect(html).toContain("CA$12.34");
  });
});
