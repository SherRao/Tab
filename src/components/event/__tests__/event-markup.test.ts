import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ClaimStatus } from "@/db/schema";
import type { PaymentHandle } from "@/lib/payment-handle-rules";
import { BalanceBreakdown } from "../balance-breakdown";
import { BalanceList } from "../balance-list";
import { ClaimRequests } from "../claim-requests";
import { EventHeader } from "../event-header";
import { EventTabs } from "../event-tabs";
import { GroupManager } from "../group-manager";
import { InviteCard } from "../invite-card";
import { PaymentsPanel } from "../payments-panel";
import { ReceiptList } from "../receipt-list";
import { YourMove } from "../your-move";

/** Makes `useState(false)` start as true, to render what a click would open. */
const openByDefault = vi.hoisted(() => ({ value: false }));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useState: (initial: unknown) =>
      react.useState(initial === false && openByDefault.value ? true : initial),
  };
});

let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  useSearchParams: () => new URLSearchParams(search),
}));

const count = (html: string, part: string) => html.split(part).length - 1;

describe("EventHeader", () => {
  const render = (
    isOwner: boolean,
    startsOn: string | null,
    canEdit = true,
    description: string | null = null,
  ) =>
    renderToStaticMarkup(
      createElement(EventHeader, {
        token: "tok",
        eventName: "Cabin",
        description,
        viewerSignedIn: true,
        canEdit,
        invited: false,
        claimPending: false,
        isOwner,
        receiptCount: 0,
        grandTotalCents: 0,
        currency: "CAD",
        startsOn,
        endsOn: null,
      }),
    );

  it("shows the description under the title with its line break, as text", () => {
    const html = render(false, null, true, "Four nights in Lisbon\nAirbnb only");
    expect(html).toContain('<p class="mt-3 max-w-2xl whitespace-pre-line');
    expect(html).toContain(">Four nights in Lisbon\nAirbnb only</p>");
  });

  it("escapes markup in the description so it shows as plain text", () => {
    const html = render(
      false,
      null,
      true,
      '<img src=x onerror="alert(1)"> & [link](https://e.test)',
    );
    expect(html).not.toContain("<img");
    expect(html).toContain(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; [link](https://e.test)",
    );
  });

  it("renders no description block when it is null or blank", () => {
    expect(render(false, null)).not.toContain("whitespace-pre-line");
    expect(render(false, null, true, "  \n ")).not.toContain("whitespace-pre-line");
  });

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
          leftoverIsSplit: false,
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
            unlistedParticipantIds: [],
            leftoverIsSplit: false,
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
      leftoverIsSplit = false,
      splitMode: "itemized" | "even" = "itemized",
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
                splitMode,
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
              leftoverIsSplit,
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

    it("calls a leftover with its own split Everything else", () => {
      const html = renderWith(2400, 200, 2000, [2], true);
      expect(html).toMatch(
        /Everything else CA\$2\.00<\/span><span class="inline-flex[^>]*><span[^>]*>Bo</,
      );
      expect(html).not.toContain("Unlisted");
    });

    it("says that items of a receipt split as a whole don't count, and names no mode", () => {
      const even = renderWith(2000, 0, 2000, [], false, "even");
      expect(even).toContain("This item doesn&#x27;t affect who pays.");
      const itemized = renderWith(2000, 0, 2000, []);
      expect(itemized).not.toContain("affect who pays");
      for (const html of [even, itemized]) {
        expect(html).toContain(">Paid by Ana<");
        expect(html).not.toMatch(/By items|As a total/);
      }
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

describe("BalanceBreakdown for a leftover with its own split", () => {
  it("lists Everything else under its receipt", () => {
    // BalanceBreakdown opens on a click, so its panel is rendered from the open state.
    openByDefault.value = true;
    const html = renderToStaticMarkup(
      createElement(BalanceBreakdown, {
        participantId: 4,
        currency: "CAD",
        breakdown: {
          items: [
            {
              expenseId: 1,
              expenseDescription: "Dinner",
              kind: "everythingElse",
              itemName: null,
              itemAmountCents: 5800,
              shareCents: 1450,
            },
          ],
          taxShareCents: 0,
          tipShareCents: 0,
          otherExtrasShareCents: 0,
          totalConsumedCents: 1450,
          totalPaidCents: 0,
          netCents: -1450,
        },
        left: "name",
        right: "amount",
      }),
    );
    openByDefault.value = false;
    expect(html).toMatch(/Everything else.*CA\$14\.50.*of CA\$58\.00/);
    expect(html).not.toMatch(/By items|As a total/);
  });
});

describe("BalanceList claims", () => {
  const guest = (id: number, name: string) => ({
    id,
    name,
    displayName: name,
    userId: null,
    invitedUserId: null,
    email: null,
    invitedAt: null,
  });
  const render = (
    claims: [number, ClaimStatus][],
    viewerParticipantId: number | null = null,
    {
      signedIn = true,
      viewerInvited = false,
      claimOnLoad,
    }: { signedIn?: boolean; viewerInvited?: boolean; claimOnLoad?: string } = {},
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
        viewerInvited,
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

  it("offers nobody to a viewer with an invitation to answer", () => {
    expect(render([], null, { viewerInvited: true, claimOnLoad: "1" })).not.toContain("as me<");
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
    expect(html).toContain('<section id="claims"');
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
          { fromId: 3, toId: 2, amountCents: 10 },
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
        viewerParticipantId: 1,
        handlesOf: new Map([
          [2, [{ service: "other", label: "Wise", handle: "@alex" } satisfies PaymentHandle]],
        ]),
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
    // Alex's handle sits under the viewer's own transfer, not someone else's to Alex.
    expect(count(html, "@alex")).toBe(1);
    expect(html).toContain('aria-label="Copy Wise handle"');
  });
});

describe("YourMove", () => {
  // The viewer is 1; a transfer is [from, to, cents].
  const render = (
    net: number,
    transfers: [number, number, number][],
    {
      viewer = { id: 9 } as { id: number } | null,
      viewerParticipantId = 1 as number | null,
      invited = false,
      isOwner = false,
      pendingClaimCount = 0,
      needsPaymentHandle = undefined as boolean | undefined,
    } = {},
  ) =>
    renderToStaticMarkup(
      createElement(YourMove, {
        viewer,
        viewerParticipantId,
        invited,
        isOwner,
        nets: new Map([[1, net]]),
        transfers: transfers.map(([fromId, toId, amountCents]) => ({ fromId, toId, amountCents })),
        pendingClaimCount,
        nameOf: new Map([
          [1, "Me"],
          [2, "Ana"],
          [3, "Ben"],
          [4, "Dev"],
        ]),
        avatarOf: new Map(),
        handlesOf: new Map(),
        needsPaymentHandle,
        editor: {
          token: "tok",
          participants: [],
          recordableSenderIds: [1],
          recipientsBySender: {},
          defaultSenderId: 1,
          claimHref: "/signin",
          currency: "CAD",
        },
      }),
    );
  /** Each block's and button's text, in order, without markup. */
  const text = (html: string) =>
    html
      .split(/(?=<button)|<\/(?:h2|p|div|li|a)>/)
      .map((block) => block.split(/<[^>]*>/).join(""))
      .filter(Boolean);

  it("leaves an invitee to their invitation, but keeps the owner's controls", () => {
    const notInTab = "not in this tab yet";
    expect(render(0, [], { viewerParticipantId: null })).toContain(notInTab);
    const invited = { viewerParticipantId: null, invited: true };
    expect(render(0, [], invited)).toBe("");
    const owner = render(0, [], { ...invited, isOwner: true });
    expect(owner).toContain("<form");
    expect(owner).not.toContain(notInTab);
  });

  it("lists who pays the viewer, to the cent", () => {
    const html = render(667, [
      [2, 1, 334],
      [3, 1, 333],
      [3, 4, 50],
    ]);
    expect(text(html)).toEqual([
      "Your summary",
      "You get back CA$6.67 from 2 people",
      "Ana pays youCA$3.34",
      "Mark as paid",
      "Ben pays youCA$3.33",
      "Mark as paid",
    ]);
  });

  it("lists who the viewer pays", () => {
    const html = render(-4210, [
      [1, 2, 2410],
      [1, 4, 1800],
    ]);
    expect(text(html)).toEqual([
      "Your summary",
      "You owe CA$42.10 to 2 people",
      "Pay AnaCA$24.10",
      "Mark as paid",
      "Pay DevCA$18.00",
      "Mark as paid",
    ]);
  });

  it("gives the overall balance when transfers run both ways, outgoing first", () => {
    const html = render(-600, [
      [3, 1, 400],
      [1, 2, 1000],
    ]);
    expect(text(html)).toEqual([
      "Your summary",
      "Overall, you owe CA$6.00",
      "Pay AnaCA$10.00",
      "Mark as paid",
      "Ben pays youCA$4.00",
      "Mark as paid",
    ]);
    const ahead = render(600, [
      [3, 1, 1000],
      [1, 2, 400],
    ]);
    expect(ahead).toContain("Overall, you get back ");
  });

  it("doesn't say settled at a net of zero while transfers are left", () => {
    const html = render(0, [
      [2, 1, 1000],
      [1, 3, 1000],
    ]);
    expect(text(html)[1]).toBe("You come out even once these are paid");
    expect(count(html, ">Mark as paid<")).toBe(2);
    expect(html).not.toContain("settled");
  });

  it("says settled, and lists nothing, when no transfer involves the viewer", () => {
    expect(text(render(0, [[2, 3, 500]]))).toEqual(["Your summary", "You&#x27;re all settled"]);
  });

  it("links to the payment handles once, only when told the viewer needs one", () => {
    const owed: [number, number, number][] = [
      [2, 1, 333],
      [3, 1, 333],
    ];
    const html = render(666, owed, { needsPaymentHandle: true });
    expect(count(html, 'href="/account#payment-handles"')).toBe(1);
    expect(text(html).slice(-2)).toEqual([
      "Let people know how you like to be paid.",
      "Add payment handle→",
    ]);
    expect(render(666, owed, { needsPaymentHandle: false })).not.toContain("/account");
    expect(render(666, owed)).not.toContain("/account");
  });

  it("links to pending claims, including for an owner who isn't on the tab", () => {
    const one = render(0, [], { viewerParticipantId: null, pendingClaimCount: 1 });
    expect(one).toContain("You&#x27;re not in this tab yet");
    expect(one).toContain('href="#claims"');
    expect(one).toContain(">1 claim request to review<");
    expect(render(0, [], { pendingClaimCount: 2 })).toContain(">2 claim requests to review<");
    expect(render(0, [])).not.toContain("#claims");
  });

  it("shows a viewer who isn't on the tab no transfers, and an anonymous one nothing", () => {
    const outside = render(0, [[2, 3, 500]], { viewerParticipantId: null });
    expect(text(outside)).toEqual(["Your summary", "You&#x27;re not in this tab yet"]);
    expect(render(0, [[2, 3, 500]], { viewer: null, viewerParticipantId: null })).toBe("");
  });
});

describe("draft tab", () => {
  const editor = {
    token: "tok",
    participants: [],
    recordableSenderIds: [1],
    recipientsBySender: { 1: [2] },
    defaultSenderId: 1,
    claimHref: "/signin",
    currency: "CAD",
  };
  const summary = (net: number, isOwner = false, draft = true) =>
    renderToStaticMarkup(
      createElement(YourMove, {
        viewer: { id: 9 },
        viewerParticipantId: 1,
        nets: new Map([[1, net]]),
        transfers: [{ fromId: 1, toId: 2, amountCents: 1234 }],
        pendingClaimCount: 1,
        nameOf: new Map(),
        avatarOf: new Map(),
        handlesOf: new Map(),
        editor,
        draft,
        isOwner,
      }),
    );

  it("gives a running total, never says settled, and keeps the claims link", () => {
    expect(summary(-4210)).toContain("So far you owe ");
    expect(summary(-4210)).toContain("CA$42.10");
    expect(summary(600)).toContain("So far you get back ");
    expect(summary(0)).toContain("So far you&#x27;re even");
    expect(summary(0)).not.toContain("settled");
    expect(summary(0)).toContain('href="#claims"');
    expect(summary(-4210)).not.toContain("CA$12.34");
    expect(summary(-4210)).not.toContain("Mark as paid");
  });

  it("gives only the owner the switch, sending the wanted state", () => {
    expect(summary(0)).not.toContain("<form");
    expect(summary(0, true)).toContain('name="draft" value="false"');
    expect(summary(0, true)).toContain("Ready to settle up");
    expect(summary(0, true, false)).toContain('name="draft" value="true"');
    expect(summary(0, true, false)).toContain("Back to draft");
  });

  it("offers no new payment and no settled stamp, but keeps history editable", () => {
    const panel = (transfers: { fromId: number; toId: number; amountCents: number }[]) =>
      renderToStaticMarkup(
        createElement(PaymentsPanel, {
          ...editor,
          draft: true,
          transfers,
          history: [
            {
              id: 1,
              fromParticipantId: 1,
              toParticipantId: 2,
              amountCents: 500,
              note: null,
              createdAt: new Date("2026-07-04T12:00:00Z"),
              recordedByName: null,
              editable: true,
            },
          ],
          nameOf: new Map(),
          avatarOf: new Map(),
          viewerParticipantId: 1,
          handlesOf: new Map(),
        }),
      );
    const html = panel([{ fromId: 1, toId: 2, amountCents: 1234 }]);
    expect(html).toContain("isn&#x27;t ready to pay yet");
    // With nothing to transfer, only the draft check keeps the stamp away.
    expect(panel([])).not.toContain("All settled");
    expect(html).not.toContain("Mark as paid");
    expect(html).not.toContain("Record a payment");
    expect(html).not.toContain("CA$12.34");
    expect(html).toContain(">Edit<");
  });

  it("is tagged in the header", () => {
    const header = (draft: boolean) =>
      renderToStaticMarkup(
        createElement(EventHeader, {
          token: "tok",
          eventName: "Cabin",
          description: null,
          viewerSignedIn: false,
          canEdit: false,
          invited: false,
          claimPending: false,
          isOwner: false,
          receiptCount: 0,
          grandTotalCents: 0,
          currency: "CAD",
          startsOn: null,
          endsOn: null,
          draft,
        }),
      );
    expect(header(true)).toContain(">Draft<");
    expect(header(false)).not.toContain(">Draft<");
  });
});

describe("settled tab", () => {
  const editor = {
    token: "tok",
    participants: [],
    recordableSenderIds: [1],
    recipientsBySender: { 1: [2] },
    defaultSenderId: 1,
    claimHref: "/signin",
    currency: "CAD",
  };
  const transfers = [{ fromId: 1, toId: 2, amountCents: 1234 }];
  const summary = (net: number) =>
    renderToStaticMarkup(
      createElement(YourMove, {
        viewer: { id: 9 },
        viewerParticipantId: 1,
        nets: new Map([[1, net]]),
        transfers,
        pendingClaimCount: 0,
        nameOf: new Map(),
        avatarOf: new Map(),
        handlesOf: new Map(),
        editor,
        settled: true,
        isOwner: true,
      }),
    );

  it("gives the balance that was left, with nothing to pay or switch", () => {
    expect(summary(-333)).toContain("You owe ");
    expect(summary(-333)).toContain("CA$3.33");
    expect(summary(333)).toContain("You get back ");
    for (const html of [summary(-333), summary(333)]) {
      expect(html).not.toMatch(/all settled|CA\$12\.34|Mark as paid|<form/);
    }
    expect(summary(0)).toContain("You&#x27;re all settled");
  });

  it("offers no payment and no all-settled stamp on the Settle up tab", () => {
    for (const suggested of [transfers, []]) {
      const html = renderToStaticMarkup(
        createElement(PaymentsPanel, {
          ...editor,
          settled: true,
          transfers: suggested,
          history: [],
          nameOf: new Map(),
          avatarOf: new Map(),
          viewerParticipantId: 1,
          handlesOf: new Map(),
        }),
      );
      expect(html).toContain("This tab is settled");
      expect(html).not.toMatch(/All settled|CA\$12\.34|Mark as paid|Record a payment/);
    }
  });

  it("is tagged and explained in the header, which drops the add and sign-in links", () => {
    const header = (isOwner: boolean, viewerSignedIn = true) =>
      renderToStaticMarkup(
        createElement(EventHeader, {
          token: "tok",
          eventName: "Cabin",
          description: null,
          viewerSignedIn,
          canEdit: isOwner,
          invited: false,
          claimPending: false,
          isOwner,
          receiptCount: 0,
          grandTotalCents: 0,
          currency: "CAD",
          startsOn: null,
          endsOn: null,
          settled: true,
        }),
      );
    for (const html of [header(true), header(false), header(false, false)]) {
      expect(html).toContain(">Settled<");
      expect(html).toContain("This tab is settled");
      expect(html).not.toMatch(/expenses\/new|Only people on this tab|Sign in to edit/);
    }
    expect(header(true)).toContain("You can reopen it in settings.");
    expect(header(false)).not.toContain("You can reopen");
  });
});

describe("InviteCard", () => {
  const card = (settled: boolean) =>
    renderToStaticMarkup(
      createElement(InviteCard, { token: "tok", participantId: 3, name: "Cy", settled }),
    );

  it("doesn't promise changes on a settled tab", () => {
    expect(card(false)).toContain("Accept to make changes here");
    expect(card(true)).not.toContain("Accept to make changes here");
    expect(card(true)).toContain("This tab is settled");
  });
});

describe("EventTabs", () => {
  const render = (query: string, settleCount = 3, groupsCount = 0) => {
    search = query;
    return renderToStaticMarkup(
      createElement(EventTabs, {
        settleCount,
        groupsCount,
        balances: "balances body",
        settle: "settle body",
        groups: "groups body",
      }),
    );
  };

  it("shows only the section the URL names, and Balances by default", () => {
    for (const [query, view] of [
      ["", "balances"],
      ["view=other", "balances"],
      ["view=settle", "settle"],
      ["view=groups", "groups"],
    ]) {
      const html = render(query);
      expect(html.match(/\w+ body/g)).toEqual([`${view} body`]);
      expect(html.match(/<a[^>]*aria-current="page"[^>]*>/g)).toEqual([
        expect.stringContaining(`href="?view=${view}"`),
      ]);
    }
  });

  it("shows counts above zero", () => {
    const html = render("", 3, 0);
    expect(html).toContain(">3</span>");
    expect(html).toContain("3 payments to make");
    expect(html).not.toContain(">0<");
    expect(html).not.toContain("0 groups");
    expect(render("", 0, 1)).toContain("1 group<");
  });
});
