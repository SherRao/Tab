import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BalanceBreakdown } from "../balance-breakdown";
import { ClaimRequests } from "../claim-requests";
import { EventHeader } from "../event-header";
import { GroupManager } from "../group-manager";
import { PaymentsPanel } from "../payments-panel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const count = (html: string, part: string) => html.split(part).length - 1;

describe("EventHeader", () => {
  const render = (isOwner: boolean, startsOn: string | null) =>
    renderToStaticMarkup(
      createElement(EventHeader, {
        token: "tok",
        eventName: "Cabin",
        viewerSignedIn: true,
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
});

describe("BalanceBreakdown", () => {
  const render = (netCents: number) =>
    renderToStaticMarkup(
      createElement(BalanceBreakdown, {
        participantId: 7,
        netCents,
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

  it("is a collapsed button only when there is a balance", () => {
    expect(render(5)).toContain('aria-expanded="false" aria-controls="breakdown-7"');
    expect(render(0)).not.toContain("<button");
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
