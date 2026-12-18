import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { NotificationSummary, NotificationView } from "@/lib/queries";

const summary = vi.hoisted(() => ({ current: null as NotificationSummary | null }));
vi.mock("@/lib/queries", () => ({ getNotificationSummary: async () => summary.current }));
vi.mock("@/content/en/releases", () => ({
  releaseNotes: {
    "0.16.0": {
      headline: "Tabs can have a <b>description</b>",
      items: ["You can describe a tab."],
    },
  },
}));
vi.mock("@/lib/notification-actions", () => ({
  openNotificationAction: async () => {},
  markAllNotificationsReadAction: async () => {},
}));

const { NotificationBell } = await import("../notification-bell");
const { NotificationList } = await import("../notification-list");

const tab = { name: "Tofino weekend", shareToken: "tok", currency: "CAD" };
function view(overrides: Partial<NotificationView>): NotificationView {
  return {
    id: 1,
    type: "added_to_tab",
    createdAt: new Date("2026-12-10T12:00:00Z"),
    read: false,
    waiting: false,
    tab,
    actorName: "Maya",
    ...overrides,
  };
}

async function renderBell(next: NotificationSummary) {
  summary.current = next;
  return renderToStaticMarkup(await NotificationBell({ userId: 1 }));
}

describe("NotificationBell", () => {
  it("shows no badge and the plain name with nothing new", async () => {
    const html = await renderBell({ attentionCount: 0, unreadCount: 0, latest: [] });
    expect(html).toContain('aria-label="Notifications"');
    expect(html).toContain('name="header-menu"');
    expect(html).not.toContain("bg-accent px-1");
    expect(html).toContain("No notifications yet.");
    expect(html).not.toContain("Mark all read");
    expect(html).toContain('href="/notifications"');
  });

  it("shows the count in a badge and in the accessible name", async () => {
    const html = await renderBell({
      attentionCount: 3,
      unreadCount: 2,
      latest: [
        view({ id: 1 }),
        view({ id: 2, type: "claim_requested", guestName: "Sam", read: true, waiting: true }),
      ],
    });
    expect(html).toContain('aria-label="Notifications, 3 need your attention"');
    expect(html).toMatch(/<span aria-hidden="true" class="[^"]*bg-accent px-1[^"]*">3<\/span>/);
    expect(html).toContain("Mark all read");
    expect(html).toContain("Needs your answer");
  });

  it("says one needs attention and caps the badge at 9+", async () => {
    expect(await renderBell({ attentionCount: 1, unreadCount: 1, latest: [] })).toContain(
      'aria-label="Notifications, 1 needs your attention"',
    );
    const html = await renderBell({ attentionCount: 12, unreadCount: 12, latest: [] });
    expect(html).toContain(">9+</span>");
    expect(html).toContain('aria-label="Notifications, 12 need your attention"');
  });
});

describe("NotificationList", () => {
  it("marks unread items with text, not color alone, and shows the payment line", () => {
    const html = renderToStaticMarkup(
      NotificationList({
        variant: "page",
        notifications: [
          view({
            id: 5,
            type: "payment_recorded",
            actorName: "Maya",
            payment: {
              amountCents: 2050,
              fromName: "Jo",
              toName: "Sam",
              direction: "to_you",
              actorIsCounterpart: false,
            },
          }),
          view({ id: 6, read: true }),
        ],
      }),
    );
    expect(html.match(/class="sr-only">Unread/g)).toHaveLength(1);
    expect(html).toContain(
      '<span class="font-medium">Jo</span> paid you <span class="font-mono tabular-nums">CA$20.50</span>',
    );
    expect(html).toContain('Recorded by <span class="font-medium">Maya</span>');
    expect(html).toContain("Dec 10, 2026");
    expect(html).toContain('name="id" value="5"');
  });

  it("escapes names", () => {
    const html = renderToStaticMarkup(
      NotificationList({
        variant: "menu",
        notifications: [view({ actorName: "<b>Maya</b>", tab: { ...tab, name: "<i>Trip</i>" } })],
      }),
    );
    expect(html).not.toContain("<b>Maya</b>");
    expect(html).not.toContain("<i>Trip</i>");
    expect(html).not.toContain("Dec 10, 2026");
  });

  it("shows a release with its headline and no tab line", () => {
    const release = { version: "0.16.0", announcedAt: new Date("2026-12-10T12:00:00Z") };
    const menu = renderToStaticMarkup(
      NotificationList({
        variant: "menu",
        notifications: [view({ type: "release", tab: null, actorName: null, release })],
      }),
    );
    expect(menu).toContain(
      'What&#x27;s new in Tab: <span class="font-medium">Tabs can have a &lt;b&gt;description&lt;/b&gt;</span>',
    );
    expect(menu).not.toContain("<b>description");
    expect(menu).not.toContain("truncate");
    expect(menu).not.toContain("0.16.0");

    const page = renderToStaticMarkup(
      NotificationList({
        variant: "page",
        notifications: [
          view({ type: "release", tab: null, actorName: null, release }),
          view({
            id: 2,
            type: "release",
            tab: null,
            actorName: null,
            release: { ...release, version: "0.9.0" },
          }),
        ],
      }),
    );
    expect(page).toContain("Dec 10, 2026");
    expect(page).toContain("Tab has been updated");
    expect(page).not.toContain("truncate");
  });
});
