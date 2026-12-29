import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Dashboard } from "@/lib/dashboard";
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
        tabs: [{ name: "Trip", shareToken: "tok", draft: true, settled: false, cents: 334 }],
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

  it("links each tab to its page with the viewer's share", () => {
    const html = render("", SPENDING);
    expect(html).toContain('href="/e/tok"');
    expect(textOf(html)).toContain("|Trip|Draft|CA$3.34|");
  });

  it("says when there's nothing to show", () => {
    expect(render("").match(/No spending to show\./g)).toHaveLength(2);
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
