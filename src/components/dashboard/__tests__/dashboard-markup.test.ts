import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Dashboard, DashboardPerson } from "@/lib/dashboard";
import { parseDashboardView } from "@/lib/dashboard-filter";
import { DashboardContent } from "../dashboard-content";

const NOTHING: Dashboard = { net: [], sections: { spending: [], people: [], history: [] } };

/** The page below its heading, at `/dashboard?<query>`. */
const render = (query: string, dashboard = NOTHING) =>
  renderToStaticMarkup(
    createElement(DashboardContent, {
      dashboard,
      view: parseDashboardView(Object.fromEntries(new URLSearchParams(query))),
    }),
  );

describe("filter controls", () => {
  const current = (html: string) =>
    [...html.matchAll(/<a[^>]*aria-current="true"[^>]*>([^<]+)</g)].map((m) => m[1]);

  it("marks only the active choice, and none while a range is in the address", () => {
    expect(current(render(""))).toEqual(["All tabs"]);
    expect(current(render("last=5"))).toEqual(["Last 5 tabs"]);
    expect(current(render("last=10&split=tab"))).toEqual(["Last 10 tabs"]);
    expect(current(render("from=2026-11-01&to=2026-11-30"))).toEqual([]);
    expect(current(render("from=2026-12-10&to=2026-12-01"))).toEqual([]);
  });

  it("fills in the range's days, and none without a range", () => {
    const attribute = (tag: string, name: string) => tag.match(`${name}="([^"]*)"`)?.[1];
    const days = (html: string) =>
      [...html.matchAll(/<input[^>]*type="date"[^>]*>/g)].map(([tag]) => [
        attribute(tag, "name"),
        attribute(tag, "value"),
      ]);
    expect(days(render("from=2026-11-01&to=2026-11-30"))).toEqual([
      ["from", "2026-11-01"],
      ["to", "2026-11-30"],
    ]);
    expect(days(render("last=5"))).toEqual([
      ["from", ""],
      ["to", ""],
    ]);
  });

  it("carries the split through the form and the links only when it's on", () => {
    const hidden = '<input type="hidden" name="split" value="tab"/>';
    expect(render("split=tab")).toContain(hidden);
    expect(render("split=tab")).toContain('href="/dashboard?last=5&amp;split=tab"');
    expect(render("")).not.toContain("split");
  });
});

/** The visible text, with a bar between elements. */
const textOf = (html: string) => html.replace(/(<[^>]*>)+/g, "|").replaceAll("&#x27;", "'");

const SPENDING: Dashboard = {
  net: [],
  sections: {
    spending: [
      {
        currency: "CAD",
        legend: ["Trip", "Cabin"],
        hasOther: true,
        months: [
          {
            month: "2026-12",
            cents: 767,
            parts: [
              { legendIndex: 0, cents: 334 },
              { legendIndex: 1, cents: 333 },
              { legendIndex: null, cents: 100 },
            ],
          },
          { month: "2025-12", cents: 50, parts: [{ legendIndex: null, cents: 50 }] },
        ],
        tabs: [
          {
            name: "Trip",
            shareToken: "tok",
            draft: true,
            settled: false,
            createdAt: new Date("2026-12-09T12:00:00Z"),
            startsOn: "2026-12-04",
            endsOn: null,
            cents: 334,
          },
          {
            name: "Lunch",
            shareToken: "tok3",
            draft: false,
            settled: false,
            createdAt: new Date("2026-11-30T23:30:00Z"),
            startsOn: null,
            endsOn: null,
            cents: 100,
          },
        ],
      },
    ],
    people: [],
    history: [],
  },
};

describe("spending", () => {
  it("prints each month with its own year and amount, without parts until split", () => {
    const text = textOf(render("", SPENDING));
    expect(text).toContain("|Dec 2026|CA$7.67|Dec 2025|CA$0.50|");
    expect(text).not.toContain("Other");
  });

  it("prints every part's tab and amount in the legend's order when split", () => {
    const text = textOf(render("split=tab", SPENDING));
    expect(text).toContain("|Trip|Cabin|Other|Dec 2026|");
    expect(text).toContain("|Dec 2026|CA$7.67|Trip|CA$3.34|Cabin|CA$3.33|Other|CA$1.00|Dec 2025|");
  });

  it("keeps the filter when the split is switched", () => {
    expect(render("last=5", SPENDING)).toContain('href="/dashboard?last=5&amp;split=tab"');
    expect(render("last=5&split=tab", SPENDING)).toMatch(
      /href="\/dashboard\?last=5">Stop splitting by tab/,
    );
  });

  it("links each tab to its page with its date and the viewer's share", () => {
    const html = render("", SPENDING);
    expect(html).toContain('href="/e/tok"');
    expect(textOf(html)).toContain("|Trip|Dec 4|Draft|CA$3.34|");
    // Undated: the UTC day it was made.
    expect(textOf(html)).toContain("|Lunch|Nov 30|CA$1.00|");
  });

  it("says when there's nothing to show", () => {
    expect(render("").match(/No spending to show\./g)).toHaveLength(2);
  });
});

describe("payments", () => {
  const person = (name: string, rest: Partial<DashboardPerson> = {}): DashboardPerson => ({
    name,
    avatar: { kind: "initial", letter: name[0] },
    username: null,
    tabName: null,
    ...rest,
  });
  const guest = person("Gus", { tabName: "Cabin" });
  const sam = person("Sam", { username: "sam_one" });
  const text = textOf(
    render("", {
      net: [],
      sections: {
        spending: [],
        people: [
          {
            currency: "CAD",
            rows: [
              { person: sam, paidViewerCents: 1000, viewerPaidCents: 250 },
              { person: guest, paidViewerCents: 0, viewerPaidCents: 40 },
              { person: person("Kit"), paidViewerCents: 5, viewerPaidCents: 0 },
            ],
          },
        ],
        history: [
          {
            currency: "CAD",
            payments: [
              {
                person: sam,
                sentByViewer: false,
                amountCents: 1000,
                tabName: "Trip",
                shareToken: "tok",
                recordedAt: new Date("2026-12-03T23:30:00Z"),
              },
              {
                person: guest,
                sentByViewer: true,
                amountCents: 40,
                tabName: "Cabin",
                shareToken: "tok2",
                recordedAt: new Date("2026-12-01T00:30:00Z"),
              },
            ],
          },
        ],
      },
    }),
  );

  it("labels guests with their tab and namesakes with their username", () => {
    expect(text).toContain("|Sam|@sam_one|Paid you|CA$10.00|You paid|CA$2.50|");
    expect(text).toContain("|Gus|on Cabin|Paid you|CA$0.00|You paid|CA$0.40|");
    expect(text).toContain("|Kit|Paid you|CA$0.05|");
  });

  it("lists who paid whom, the tab, the UTC day, and the amount", () => {
    expect(text).toContain("|Sam| @sam_one| paid you|Trip| · Dec 3, 2026|CA$10.00|");
    expect(text).toContain("|You paid |Gus|Cabin| · Dec 1, 2026|CA$0.40|");
  });

  it("says when there's nothing to show", () => {
    expect(render("").match(/No payments to show\./g)).toHaveLength(2);
  });
});

describe("invalid range", () => {
  it("shows what to fix and only the net position", () => {
    const html = render("from=2026-12-10&to=2026-12-01", {
      net: [{ currency: "CAD", owedToViewerCents: 0, viewerOwesCents: 334 }],
      sections: null,
    });
    expect(html).toContain("The end date must not be before the start date.");
    expect(html).toContain("CA$3.34");
    expect(html.match(/<h2/g)).toHaveLength(1);
    expect(render("from=2026-02-30")).toContain("That date isn&#x27;t valid.");
  });
});
