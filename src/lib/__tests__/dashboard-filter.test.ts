import { describe, expect, it } from "vitest";
import { dashboardPath, parseDashboardView, type DashboardFilter } from "../dashboard-filter";

const filterOf = (params: Parameters<typeof parseDashboardView>[0]) =>
  parseDashboardView(params).filter;

describe("parseDashboardView", () => {
  it("defaults to all tabs with the split off", () => {
    expect(parseDashboardView({})).toEqual({ filter: { kind: "all" }, splitByTab: false });
  });

  it("reads the offered tab counts and treats any other as all tabs", () => {
    expect(filterOf({ last: "5" })).toEqual({ kind: "last", count: 5 });
    expect(filterOf({ last: "10" })).toEqual({ kind: "last", count: 10 });
    for (const last of ["7", "0", "-5", "5.0", "five", ""]) {
      expect(filterOf({ last }), last).toEqual({ kind: "all" });
    }
  });

  it("reads a range with either end open", () => {
    expect(filterOf({ from: "2026-11-01", to: "2026-11-30" })).toEqual({
      kind: "range",
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(filterOf({ from: "2026-11-01", to: "" })).toEqual({
      kind: "range",
      from: "2026-11-01",
      to: null,
    });
    expect(filterOf({ to: "2026-11-30" })).toEqual({ kind: "range", from: null, to: "2026-11-30" });
  });

  it("accepts a single day and reads blank ends as all tabs", () => {
    expect(filterOf({ from: "2026-12-10", to: "2026-12-10" }).kind).toBe("range");
    expect(filterOf({ from: "", to: " " })).toEqual({ kind: "all" });
  });

  it("rejects an impossible day and a reversed range, keeping what was typed", () => {
    expect(filterOf({ from: "2026-02-30" })).toEqual({
      kind: "invalid",
      reason: "invalid_day",
      from: "2026-02-30",
      to: "",
    });
    expect(filterOf({ from: "2026-12-10", to: "2026-12-01" })).toEqual({
      kind: "invalid",
      reason: "reversed",
      from: "2026-12-10",
      to: "2026-12-01",
    });
  });

  it("lets a range win over a count, but not a blank one", () => {
    expect(filterOf({ last: "5", from: "2026-11-01" }).kind).toBe("range");
    expect(filterOf({ last: "5", from: "", to: "" })).toEqual({ kind: "last", count: 5 });
  });

  it("uses the first value of a repeated parameter", () => {
    expect(filterOf({ last: ["10", "5"] })).toEqual({ kind: "last", count: 10 });
    expect(parseDashboardView({ split: ["tab", "no"] }).splitByTab).toBe(true);
  });

  it("reads any split other than `tab` as off", () => {
    expect(parseDashboardView({ split: "month" }).splitByTab).toBe(false);
  });
});

describe("dashboardPath", () => {
  const cases: [DashboardFilter, string][] = [
    [{ kind: "all" }, ""],
    [{ kind: "last", count: 5 }, "last=5"],
    [{ kind: "last", count: 10 }, "last=10"],
    [{ kind: "range", from: "2026-11-01", to: "2026-11-30" }, "from=2026-11-01&to=2026-11-30"],
    [{ kind: "range", from: null, to: "2026-11-30" }, "to=2026-11-30"],
    [
      { kind: "invalid", reason: "reversed", from: "2026-12-10", to: "2026-12-01" },
      "from=2026-12-10&to=2026-12-01",
    ],
  ];

  it.each(cases)("writes one filter and keeps the split only when it's on: %o", (filter, query) => {
    const off = dashboardPath({ filter, splitByTab: false });
    const on = dashboardPath({ filter, splitByTab: true });
    expect(off).toBe(`/dashboard${query && `?${query}`}`);
    expect(on).toBe(`/dashboard?${query && `${query}&`}split=tab`);
    const params = Object.fromEntries(new URL(on, "https://tab.test").searchParams);
    expect(parseDashboardView(params)).toEqual({ filter, splitByTab: true });
  });
});
